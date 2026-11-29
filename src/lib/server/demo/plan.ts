/**
 * Beispieldaten planen – reine Rechnung ohne Datenbank, damit sie testbar ist.
 * Aus «heute» und einem festen Zufall entsteht immer derselbe Datensatz,
 * passend zur aktuellen Uhrzeit (Upload, Bewertung oder Wochenbewertung).
 */
import {
	DAY_START_HOUR,
	VOTING_START_HOUR,
	addDays,
	at,
	isRevealed,
	isoWeekday,
	themePhase,
	type Day
} from '../../schedule.ts';
import type { PhotoExif } from '../../types.ts';
import {
	CAMERAS,
	CHAT_LINES,
	DIRECT_LINES,
	FEEDBACK,
	HELP_QUESTIONS,
	PEOPLE,
	PLACES,
	REACTIONS,
	THEMES
} from './content.ts';

/** Anzahl verschiedener Bilder, die sich die Beispielfotos teilen. */
export const IMAGE_COUNT = 200;
const MONDAY = 1;

/** Fester Zufall (mulberry32): gleicher Startwert → gleiche Folge. */
export function random(seed: number) {
	let s = seed >>> 0;
	return () => {
		s = (s + 0x6d2b79f5) >>> 0;
		let t = s;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** Bild n: Hoch-, Quer- oder quadratisches Format (fest pro Bild). */
export function imageShape(n: number) {
	if (n % 6 === 0) return { width: 1600, height: 2400 };
	if (n % 11 === 0) return { width: 2000, height: 2000 };
	return { width: 2400, height: 1600 };
}

export interface PlannedPhoto {
	ref: number;
	person: number;
	theme: number;
	day: Day;
	image: number;
	width: number;
	height: number;
	quality: number;
	feedbackWanted: boolean;
	createdAt: Date;
	exif: PhotoExif;
}

export interface Plan {
	themes: {
		title: string;
		description: string;
		startDate: Day;
		endDate: Day | null;
		weeklyVoteDay: number;
		feedback: boolean;
		members: number[];
	}[];
	photos: PlannedPhoto[];
	/** voter: Index in PEOPLE */
	votes: { photo: number; voter: number; stars: number }[];
	weeklyVotes: { theme: number; voteDay: Day; voter: number; photo: number; points: number }[];
	feedback: { photo: number; author: number; body: string; createdAt: Date }[];
	rounds: { theme: number; startsAt: Date; endsAt: Date; participants: number[] }[];
	/** author: Index in PEOPLE oder 'admin'; mentions ebenso */
	chats: {
		kind: 'theme' | 'direct' | 'help';
		theme?: number;
		messages: {
			author: number;
			body: string;
			createdAt: Date;
			replyTo?: number;
			mentions: (number | 'admin')[];
			reactions: { person: number; emoji: string }[];
		}[];
		pin?: number;
	}[];
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/**
 * @param today Wettbewerbstag (gameDay) in Zürich
 * @param now aktueller Zeitpunkt (bestimmt die Phase des heutigen Tages)
 * @param adminName Name des Admins für eine Erwähnung im Chat (oder null)
 * @param retentionDays Chatnachrichten müssen jünger sein, sonst wären sie schon gelöscht
 */
export function planDemo(input: {
	today: Day;
	now: Date;
	adminName: string | null;
	retentionDays: number;
	seed?: number;
}): Plan {
	const { today, now, adminName } = input;
	const rnd = random(input.seed ?? 20261129);
	const pick = <T>(list: readonly T[]) => list[Math.floor(rnd() * list.length)];
	const gauss = () => (rnd() + rnd() + rnd() - 1.5) * 1.15; // ungefähr normalverteilt

	const themes = THEMES.map((t) => ({
		title: t.title,
		description: t.description,
		startDate: addDays(today, t.start),
		endDate: t.end === null ? null : addDays(today, t.end),
		weeklyVoteDay: MONDAY,
		feedback: t.feedback,
		members: [...t.members] as number[]
	}));

	// Jede Person hat ein, zwei Lieblingskameras
	const cameras = PEOPLE.map((_, i) => [
		CAMERAS[i % CAMERAS.length],
		CAMERAS[(i * 3 + 1) % CAMERAS.length]
	]);

	// ------------------------------------------------------------- Fotos
	const photos: PlannedPhoto[] = [];
	let imageCursor = 0;
	themes.forEach((theme, ti) => {
		const schedule = {
			startDate: theme.startDate,
			endDate: theme.endDate,
			endedAt: null,
			weeklyVoteDay: MONDAY
		};
		const phase = themePhase(schedule, now);
		const last = theme.endDate && theme.endDate < today ? theme.endDate : today;
		for (let day = theme.startDate; day <= last; day = addDays(day, 1)) {
			if (isoWeekday(day) === MONDAY) continue; // Wochenbewertung, kein Upload
			const isToday = day === today;
			if (isToday && phase.kind !== 'upload' && phase.kind !== 'voting') continue;
			for (const person of theme.members) {
				// Heute tagsüber: erst ein Teil hat schon hochgeladen
				const chance = PEOPLE[person].activity * (isToday && phase.kind === 'upload' ? 0.55 : 1);
				if (rnd() > chance) continue;
				const image = imageCursor++ % IMAGE_COUNT;
				const hour = 7 + Math.floor(rnd() * 12);
				const takenAt = at(day, hour, Math.floor(rnd() * 60));
				const exif: PhotoExif = { ...pick(cameras[person]), takenAt: takenAt.toISOString() };
				if (rnd() < 0.4) {
					const [lat, lon] = pick(PLACES);
					Object.assign(exif, {
						latitude: lat + (rnd() - 0.5) * 0.04,
						longitude: lon + (rnd() - 0.5) * 0.04
					});
				}
				photos.push({
					ref: photos.length,
					person,
					theme: ti,
					day,
					image,
					...imageShape(image),
					// Können zählt, aber jeder Tag ist anders – so wechseln die Sieger
					quality: PEOPLE[person].skill * 0.55 + gauss() * 0.85,
					feedbackWanted: rnd() < 0.7,
					createdAt: new Date(takenAt.getTime() + (10 + rnd() * 60) * 60_000),
					exif
				});
			}
		}
	});

	// ------------------------------------------------------------- Sterne
	const votes: Plan['votes'] = [];
	for (const p of photos) {
		const revealed = isRevealed(p.day, now);
		const votingNow = !revealed && now >= at(p.day, VOTING_START_HOUR);
		if (!revealed && !votingNow) continue;
		for (const voter of themes[p.theme].members) {
			if (voter === p.person) continue;
			// Laufende Bewertung: erst etwa die Hälfte hat schon bewertet
			if (rnd() > (votingNow ? 0.45 : 0.86)) continue;
			const stars = Math.round(3 + p.quality - PEOPLE[voter].strictness + gauss() * 0.6);
			votes.push({ photo: p.ref, voter, stars: clamp(stars, 1, 5) });
		}
	}

	// ------------------------------------------------------------- Wochenfoto
	const weeklyVotes: Plan['weeklyVotes'] = [];
	themes.forEach((theme, ti) => {
		const last = theme.endDate && theme.endDate < today ? theme.endDate : today;
		for (let day = addDays(theme.startDate, 1); day <= last; day = addDays(day, 1)) {
			if (isoWeekday(day) !== MONDAY || now < at(day, DAY_START_HOUR)) continue;
			const week = photos.filter((p) => p.theme === ti && p.day >= addDays(day, -6) && p.day < day);
			if (week.length < 3) continue;
			const partial = !isRevealed(day, now); // heute ist Wochenbewertung: noch nicht alle
			for (const voter of theme.members) {
				if (rnd() > (partial ? 0.5 : 0.9)) continue;
				const favourites = week
					.filter((p) => p.person !== voter)
					.map((p) => ({ p, score: p.quality + gauss() * 0.5 }))
					.sort((a, b) => b.score - a.score)
					.slice(0, 3);
				favourites.forEach(({ p }, i) =>
					weeklyVotes.push({ theme: ti, voteDay: day, voter, photo: p.ref, points: 3 - i })
				);
			}
		}
	});

	// ------------------------------------------------------------- Feedback
	const feedback: Plan['feedback'] = [];
	const revealedPhotos = photos.filter((p) => p.feedbackWanted && isRevealed(p.day, now));
	for (let i = 0; i < 150 && revealedPhotos.length; i++) {
		const p = pick(revealedPhotos);
		const others = themes[p.theme].members.filter((m) => m !== p.person);
		const revealAt = at(addDays(p.day, 1), DAY_START_HOUR);
		const createdAt = new Date(
			Math.min(now.getTime() - 60_000, revealAt.getTime() + rnd() * 40 * 3_600_000)
		);
		feedback.push({ photo: p.ref, author: pick(others), body: pick(FEEDBACK), createdAt });
	}

	// ------------------------------------------------------------- Feedback-Runden (vergangene)
	const rounds: Plan['rounds'] = [];
	themes.forEach((theme, ti) => {
		if (!theme.feedback) return;
		for (let day = theme.startDate; day <= today; day = addDays(day, 1)) {
			if (isoWeekday(day) !== MONDAY) continue;
			const startsAt = at(day, 19);
			const endsAt = new Date(startsAt.getTime() + 24 * 3_600_000);
			if (endsAt > now) continue; // die laufende/nächste legt die App selbst an
			rounds.push({
				theme: ti,
				startsAt,
				endsAt,
				participants: theme.members.filter(() => rnd() < 0.6)
			});
		}
	});

	// ------------------------------------------------------------- Chats
	// Nachrichten innerhalb der Aufbewahrung (sonst wären sie schon gelöscht)
	const span = Math.min(10, Math.max(1, input.retentionDays - 1)) * 24 * 3_600_000;
	const chats: Plan['chats'] = [];
	const running = themes
		.map((t, i) => ({ t, i }))
		.filter(({ t }) => t.startDate <= today && (!t.endDate || t.endDate >= today));
	for (const { t, i } of running) {
		const count = 18 + Math.floor(rnd() * 10);
		const times = Array.from({ length: count }, () => now.getTime() - rnd() * span).sort(
			(a, b) => a - b
		);
		const messages: Plan['chats'][number]['messages'] = times.map((time, k) => ({
			author: pick(t.members),
			body: CHAT_LINES[(k + i * 7) % CHAT_LINES.length],
			createdAt: new Date(time),
			mentions: [],
			reactions: t.members
				.filter(() => rnd() < 0.18)
				.map((person) => ({ person, emoji: pick(REACTIONS) }))
		}));
		// Eine Antwort mit Zitat und eine Erwähnung
		if (messages.length > 6) messages[5].replyTo = 4;
		const mentioned = t.members[(i + 2) % t.members.length];
		const target = messages.at(-3)!;
		if (adminName && i === running[0].i) {
			target.body = `@${adminName} kommst du am Samstag auch mit?`;
			target.mentions = ['admin'];
		} else {
			target.body = `@${PEOPLE[mentioned].name} wie hast du das gestern fotografiert?`;
			target.mentions = [mentioned];
		}
		chats.push({ kind: 'theme', theme: i, messages, pin: 1 });
	}
	// Einzelchat mit dir und zwei Fragen im Hilfe-Chat
	chats.push({
		kind: 'direct',
		messages: DIRECT_LINES.map((body, k) => ({
			author: 0,
			body,
			createdAt: new Date(now.getTime() - (90 - k * 5) * 60_000),
			mentions: [],
			reactions: []
		}))
	});
	chats.push({
		kind: 'help',
		messages: HELP_QUESTIONS.map((body, k) => ({
			author: 4 + k * 3,
			body,
			createdAt: new Date(now.getTime() - (2 - k) * 24 * 3_600_000 - 3_600_000),
			mentions: [],
			reactions: []
		}))
	});

	return { themes, photos, votes, weeklyVotes, feedback, rounds, chats };
}
