/**
 * Beispieldaten laden und entfernen – nur auf der Beta-Instanz (APP_CHANNEL=beta).
 * Alle Beispiel-Personen und -Themen sind markiert (is_demo); «Entfernen»
 * löscht genau diese samt Fotos, Bewertungen, Chats und Dateien.
 */
import { rm } from 'node:fs/promises';
import path from 'node:path';
import { and, count, eq, inArray, or } from 'drizzle-orm';
import { adminRetention, expiresAt } from '../../chat-rules.ts';
import { addDays, at, gameDay } from '../../schedule.ts';
import { directChat, helpChat, themeChat } from '../chat.ts';
import { deleteAvatars } from '../avatars.ts';
import { config } from '../config.ts';
import { db } from '../db.ts';
import { UserError } from '../errors.ts';
import { DEMO_MAIL_DOMAIN } from '../mail.ts';
import { originalFile, thumbFile } from '../photos.ts';
import {
	chatMembers,
	chatReads,
	chats,
	feedback,
	feedbackRoundMembers,
	feedbackRounds,
	messageMentions,
	messagePins,
	messageReactions,
	messages,
	photos,
	themeMembers,
	themes,
	users,
	votes,
	weeklyVotes,
	type User
} from '../schema.ts';
import { getSettings } from '../settings.ts';
import { now as currentTime } from '../time.ts';
import { PEOPLE } from './content.ts';
import { ensureImages, placePhoto } from './images.ts';
import { planDemo } from './plan.ts';

/** Nur auf der Beta-Instanz – auch der Server prüft das bei jedem Aufruf. */
export function requireBeta() {
	if (config.channel !== 'beta')
		throw new UserError('Beispieldaten gibt es nur auf der Beta-Instanz.', 404);
}

// --------------------------------------------------------------- Fortschritt

export interface DemoStatus {
	running: boolean;
	step: string;
	/** 0 … 1 */
	progress: number;
	error: string | null;
	/** Hinweis nach dem Laden, z.B. «12 Bilder als Platzhalter (offline)» */
	note: string | null;
}

let status: DemoStatus = { running: false, step: '', progress: 0, error: null, note: null };
export const demoStatus = () => status;
const report = (step: string, progress: number) => (status = { ...status, step, progress });

/** Was ist gerade geladen? */
export async function demoSummary() {
	const [[u], [t], [p]] = await Promise.all([
		db.select({ n: count() }).from(users).where(eq(users.isDemo, true)),
		db.select({ n: count() }).from(themes).where(eq(themes.isDemo, true)),
		db
			.select({ n: count() })
			.from(photos)
			.innerJoin(themes, eq(photos.themeId, themes.id))
			.where(eq(themes.isDemo, true))
	]);
	const people = await db
		.select({ id: users.id, name: users.name })
		.from(users)
		.where(eq(users.isDemo, true))
		.orderBy(users.name);
	return { people: u.n, themes: t.n, photos: p.n, list: people };
}

// --------------------------------------------------------------- Laden

/** Startet das Laden im Hintergrund (Fortschritt über demoStatus). */
export function startLoading(admin: User, joinMe: boolean) {
	requireBeta();
	if (status.running) throw new UserError('Die Beispieldaten werden gerade geladen.');
	status = { running: true, step: 'Vorbereiten', progress: 0, error: null, note: null };
	void load(admin, joinMe)
		.then((note) => (status = { running: false, step: 'Fertig', progress: 1, error: null, note }))
		.catch((e) => {
			console.error('Beispieldaten:', e);
			status = { ...status, running: false, error: String(e?.message ?? e) };
		});
}

const slug = (name: string) =>
	name
		.toLowerCase()
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.replace(/[^a-z0-9]+/g, '.');

/** In Häppchen einfügen (sehr lange Einfüge-Befehle mag PostgreSQL nicht). */
async function insertChunks<T>(rows: T[], insert: (chunk: T[]) => Promise<unknown>, size = 500) {
	for (let i = 0; i < rows.length; i += size) await insert(rows.slice(i, i + size));
}

async function load(admin: User, joinMe: boolean) {
	await removeDemo(false);

	report('Bilder herunterladen', 0);
	const images = await ensureImages((done) => report('Bilder herunterladen', (done / 200) * 0.45));

	const t = currentTime();
	const today = gameDay(t);
	const retention = adminRetention((await getSettings()).chatRetentionDays);
	const plan = planDemo({
		today,
		now: t,
		adminName: joinMe ? admin.name : null,
		retentionDays: retention
	});

	// ---- Personen und Themen
	report('Personen und Themen anlegen', 0.47);
	const people = await db
		.insert(users)
		.values(
			PEOPLE.map((p, i) => ({
				email: `${slug(p.name)}${DEMO_MAIL_DOMAIN}`,
				name: p.name,
				folder: `beispiel-${slug(p.name).replace('.', '-')}`,
				isDemo: true,
				onboardedAt: t,
				createdAt: at(addDays(today, -125 + i * 2), 12)
			}))
		)
		.returning({ id: users.id, folder: users.folder });
	const person = (i: number) => people[i].id;

	const themeRows = await db
		.insert(themes)
		.values(
			plan.themes.map((th) => ({
				title: th.title,
				description: th.description,
				startDate: th.startDate,
				endDate: th.endDate,
				weeklyVoteDay: th.weeklyVoteDay,
				feedbackDay: th.feedback ? 1 : null,
				feedbackTime: th.feedback ? '19:00' : null,
				feedbackHours: 24,
				createdBy: admin.id,
				isDemo: true,
				createdAt: at(addDays(th.startDate, -3), 12)
			}))
		)
		.returning({ id: themes.id });
	const themeId = (i: number) => themeRows[i].id;

	const memberships = plan.themes.flatMap((th, ti) =>
		th.members.map((m) => ({
			themeId: themeId(ti),
			userId: person(m),
			joinedAt: at(th.startDate, 6)
		}))
	);
	if (joinMe) {
		plan.themes.forEach((th, ti) => {
			const running = th.startDate <= today && (!th.endDate || th.endDate >= today);
			if (running) memberships.push({ themeId: themeId(ti), userId: admin.id, joinedAt: t });
		});
	}
	await db.insert(themeMembers).values(memberships);

	// ---- Fotos
	report('Fotos anlegen', 0.5);
	const photoIds: number[] = [];
	await insertChunks(plan.photos, async (chunk) => {
		const rows = await db
			.insert(photos)
			.values(
				chunk.map((p) => ({
					userId: person(p.person),
					themeId: themeId(p.theme),
					day: p.day,
					originalPath: `${people[p.person].folder}/${p.day}_${slug(plan.themes[p.theme].title)}_${p.image}.jpg`,
					width: p.width,
					height: p.height,
					sizeBytes: 380_000 + p.image * 997,
					exif: p.exif,
					feedbackWanted: p.feedbackWanted,
					createdAt: p.createdAt
				}))
			)
			.returning({ id: photos.id, originalPath: photos.originalPath });
		photoIds.push(...rows.map((r) => r.id));
		for (const [k, r] of rows.entries()) await placePhoto(r.id, r.originalPath, chunk[k].image);
		report('Fotos anlegen', 0.5 + (photoIds.length / plan.photos.length) * 0.25);
	});
	const photoId = (ref: number) => photoIds[ref];

	// ---- Bewertungen, Wochenfoto, Feedback, Feedback-Runden
	report('Bewertungen und Feedback', 0.78);
	await insertChunks(plan.votes, (chunk) =>
		db.insert(votes).values(
			chunk.map((v) => ({
				photoId: photoId(v.photo),
				voterId: person(v.voter),
				stars: v.stars,
				createdAt: at(plan.photos[v.photo].day, 21)
			}))
		)
	);
	await insertChunks(plan.weeklyVotes, (chunk) =>
		db.insert(weeklyVotes).values(
			chunk.map((v) => ({
				themeId: themeId(v.theme),
				voteDay: v.voteDay,
				voterId: person(v.voter),
				photoId: photoId(v.photo),
				points: v.points
			}))
		)
	);
	await insertChunks(plan.feedback, (chunk) =>
		db.insert(feedback).values(
			chunk.map((f) => ({
				photoId: photoId(f.photo),
				authorId: person(f.author),
				body: f.body,
				createdAt: f.createdAt
			}))
		)
	);
	for (const r of plan.rounds) {
		const [round] = await db
			.insert(feedbackRounds)
			.values({ themeId: themeId(r.theme), startsAt: r.startsAt, endsAt: r.endsAt })
			.onConflictDoNothing()
			.returning({ id: feedbackRounds.id });
		if (round && r.participants.length) {
			await db
				.insert(feedbackRoundMembers)
				.values(
					r.participants.map((m) => ({ roundId: round.id, userId: person(m), participating: true }))
				);
		}
	}

	// ---- Chats
	report('Chats', 0.9);
	for (const c of plan.chats) {
		const chat =
			c.kind === 'theme'
				? await themeChat(themeId(c.theme!))
				: c.kind === 'help'
					? await helpChat()
					: await directChat(admin.id, person(0));
		const ids: number[] = [];
		for (const m of c.messages) {
			const [row] = await db
				.insert(messages)
				.values({
					chatId: chat.id,
					authorId: person(m.author),
					body: m.body,
					replyToId: m.replyTo !== undefined ? ids[m.replyTo] : null,
					createdAt: m.createdAt,
					expiresAt: expiresAt(m.createdAt, retention)
				})
				.returning({ id: messages.id });
			ids.push(row.id);
			const mentioned = m.mentions.map((x) => (x === 'admin' ? admin.id : person(x)));
			if (mentioned.length) {
				await db
					.insert(messageMentions)
					.values(mentioned.map((userId) => ({ messageId: row.id, userId })));
			}
			if (m.reactions.length) {
				await db
					.insert(messageReactions)
					.values(
						m.reactions.map((r) => ({
							messageId: row.id,
							userId: person(r.person),
							emoji: r.emoji
						}))
					)
					.onConflictDoNothing();
			}
		}
		// Gelesen bis vor ein paar Stunden – nur das Neueste ist ungelesen
		const readers = new Set([admin.id, ...people.map((p) => p.id)]);
		const lastOld = (hoursAgo: number) =>
			ids
				.filter((_, k) => c.messages[k].createdAt.getTime() < t.getTime() - hoursAgo * 3_600_000)
				.at(-1);
		const reads = [...readers]
			.map((userId, k) => ({ chatId: chat.id, userId, lastReadId: lastOld(4 + ((k * 7) % 30)) }))
			.filter((r): r is { chatId: number; userId: number; lastReadId: number } => !!r.lastReadId);
		if (reads.length) await db.insert(chatReads).values(reads).onConflictDoNothing();

		if (c.pin !== undefined && ids[c.pin]) {
			await db.insert(messagePins).values({
				messageId: ids[c.pin],
				chatId: chat.id,
				pinnedBy: person(c.messages[c.pin].author),
				until: new Date(t.getTime() + 48 * 3_600_000)
			});
		}
	}

	return images.placeholders
		? `${images.placeholders} von 200 Bildern sind Platzhalter (kein Internet beim Laden).`
		: null;
}

// --------------------------------------------------------------- Entfernen

/** Entfernt alle Beispieldaten samt Dateien. Echte Daten bleiben unberührt. */
export async function removeDemo(check = true) {
	if (check) requireBeta();
	const demoUsers = (
		await db.select({ id: users.id }).from(users).where(eq(users.isDemo, true))
	).map((u) => u.id);
	const demoThemes = (
		await db.select({ id: themes.id }).from(themes).where(eq(themes.isDemo, true))
	).map((t) => t.id);
	if (!demoUsers.length && !demoThemes.length) return;

	// Dateien aller Fotos von Beispielpersonen oder in Beispielthemen
	const files = await db
		.select({ id: photos.id, originalPath: photos.originalPath })
		.from(photos)
		.where(
			or(
				demoUsers.length ? inArray(photos.userId, demoUsers) : undefined,
				demoThemes.length ? inArray(photos.themeId, demoThemes) : undefined
			)
		);
	for (const f of files) {
		await rm(path.dirname(thumbFile(f.id, 480)), { recursive: true, force: true });
		await rm(originalFile(f), { force: true });
	}
	for (const folder of new Set(files.map((f) => f.originalPath.split('/')[0]))) {
		if (folder.startsWith('beispiel-')) {
			await rm(path.dirname(originalFile({ originalPath: `${folder}/x` })), {
				recursive: true,
				force: true
			});
		}
	}

	// Einzelchats mit Beispielpersonen (gehören keinem Thema)
	if (demoUsers.length) {
		const direct = await db
			.selectDistinct({ chatId: chatMembers.chatId })
			.from(chatMembers)
			.where(inArray(chatMembers.userId, demoUsers));
		if (direct.length) {
			await db.delete(chats).where(
				and(
					inArray(
						chats.id,
						direct.map((d) => d.chatId)
					),
					eq(chats.kind, 'direct')
				)
			);
		}
	}
	// Themen und Personen; alles Weitere (Fotos, Stimmen, Chats …) folgt automatisch
	if (demoThemes.length) await db.delete(themes).where(inArray(themes.id, demoThemes));
	if (demoUsers.length) {
		await db.delete(users).where(inArray(users.id, demoUsers));
		await deleteAvatars(demoUsers);
	}
}

export async function startRemoving() {
	requireBeta();
	if (status.running) throw new UserError('Die Beispieldaten werden gerade geladen.');
	await removeDemo();
	status = { running: false, step: '', progress: 0, error: null, note: null };
}
