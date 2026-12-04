import { and, eq, inArray, notInArray, sql } from 'drizzle-orm';
import {
	gameDay,
	isPhotoPublic,
	isRevealed,
	openVoting,
	revealDelay,
	type ThemeSchedule
} from '../schedule.ts';
import { dailyWinners, rankDaily, weeklyWinners } from '../scoring.ts';
import { db } from './db.ts';
import { photos, themes, users, votes, weeklyVotes, type Photo, type User } from './schema.ts';
import { canSeeTheme, hiddenThemeIds } from './theme-access.ts';
import { isMember } from './themes.ts';
import type { FeedPhoto } from '../types.ts';
import { groupByWeek, isWow, weekStart } from '../wow.ts';

export type { FeedPhoto };

type PhotoRow = Pick<
	Photo,
	'id' | 'day' | 'width' | 'height' | 'userId' | 'themeId' | 'feedbackWanted'
> & {
	userName: string;
};

/** Spalten, die `decorate()` braucht. */
export const photoColumns = {
	id: photos.id,
	day: photos.day,
	width: photos.width,
	height: photos.height,
	userId: photos.userId,
	themeId: photos.themeId,
	feedbackWanted: photos.feedbackWanted,
	userName: users.name
};

/** Stabile, pro Betrachter unterschiedliche Reihenfolge, damit die Position nicht beeinflusst. */
const shuffleKey = (photoId: number, viewerId: number) =>
	(photoId * 7919 + viewerId * 104729) % 9973;

const groupKey = (r: { themeId: number; day: string }) => `${r.themeId}:${r.day}`;

/**
 * Ergänzt Fotos um Bewertungen, Ränge und blendet Namen bis zur Enthüllung aus.
 * Die Ränge gelten immer für alle Fotos eines Thementags, auch wenn nur ein Teil
 * davon angezeigt wird (z.B. gefiltert nach Person).
 */
export async function decorate(
	rows: PhotoRow[],
	viewerId: number,
	now: Date
): Promise<FeedPhoto[]> {
	if (rows.length === 0) return [];
	const groups = new Set(rows.map(groupKey));
	const groupPhotos = (
		await db
			.select({ id: photos.id, themeId: photos.themeId, day: photos.day })
			.from(photos)
			.where(
				and(
					inArray(photos.themeId, [...new Set(rows.map((r) => r.themeId))]),
					inArray(photos.day, [...new Set(rows.map((r) => r.day))])
				)
			)
	).filter((p) => groups.has(groupKey(p)));
	const rhythms = new Map(
		(
			await db
				.select({ id: themes.id, rhythm: themes.rhythm })
				.from(themes)
				.where(inArray(themes.id, [...new Set(rows.map((r) => r.themeId))]))
		).map((r) => [r.id, r.rhythm])
	);
	const voteRows = await db
		.select({ photoId: votes.photoId, voterId: votes.voterId, stars: votes.stars })
		.from(votes)
		.where(
			inArray(
				votes.photoId,
				groupPhotos.map((p) => p.id)
			)
		);
	const starsOf = Map.groupBy(voteRows, (v) => v.photoId);

	const result: FeedPhoto[] = [];
	for (const [key, groupRows] of Map.groupBy(rows, groupKey)) {
		const day = groupRows[0].day;
		const rhythm = rhythms.get(groupRows[0].themeId) ?? 'daily';
		const revealed = isRevealed(day, now, rhythm);
		const ranking = revealed
			? new Map(
					rankDaily(
						groupPhotos
							.filter((p) => groupKey(p) === key)
							.map((p) => ({
								photoId: p.id,
								stars: (starsOf.get(p.id) ?? []).map((v) => v.stars)
							}))
					).map((x) => [x.photoId, x])
				)
			: null;

		const decorated = groupRows.map((r): FeedPhoto => {
			const isOwn = r.userId === viewerId;
			const ranked = ranking?.get(r.id);
			return {
				id: r.id,
				day: r.day,
				width: r.width,
				height: r.height,
				isOwn,
				userName: revealed || isOwn ? r.userName : null,
				userId: revealed || isOwn ? r.userId : null,
				feedbackWanted: r.feedbackWanted,
				myStars: starsOf.get(r.id)?.find((v) => v.voterId === viewerId)?.stars ?? null,
				average: ranked?.average ?? null,
				votes: ranked?.votes ?? null,
				rank: ranked?.rank ?? null,
				themeId: r.themeId,
				rhythm,
				badge: ranked?.rank === 1 && ranked.votes ? 'day' : null
			};
		});
		decorated.sort((a, b) =>
			revealed
				? a.rank! - b.rank! || a.id - b.id
				: shuffleKey(a.id, viewerId) - shuffleKey(b.id, viewerId)
		);
		result.push(...decorated);
	}
	return result;
}

/** Alle Fotos eines Tages in einem Thema. Fremde Fotos erst ab 20:00. */
export async function getDayPhotos(themeId: number, day: string, viewerId: number, now: Date) {
	const rows = await db
		.select(photoColumns)
		.from(photos)
		.innerJoin(users, eq(photos.userId, users.id))
		.where(and(eq(photos.themeId, themeId), eq(photos.day, day)));
	const visible = isPhotoPublic(day, now) ? rows : rows.filter((r) => r.userId === viewerId);
	return decorate(visible, viewerId, now);
}

// --------------------------------------------------------------- Galerie

/** Bedingung für Abfragen auf `photos` mit `themes`: nur enthüllte Runden. */
export const revealedPhotos = (now: Date) =>
	sql`${photos.day} + (case when ${themes.rhythm} = 'monthly' then ${sql.raw(String(revealDelay('monthly')))} else ${sql.raw(String(revealDelay('daily')))} end) <= ${gameDay(now)}::date`;

/** Tagessieger und Wochenfotos aller enthüllten Runden. */
export async function getWinners(now: Date) {
	const daily = await db
		.select({
			photoId: photos.id,
			themeId: photos.themeId,
			day: photos.day,
			votes: sql<number>`count(${votes.stars})::int`,
			sum: sql<number>`coalesce(sum(${votes.stars}), 0)::int`
		})
		.from(photos)
		.innerJoin(votes, eq(votes.photoId, photos.id))
		.innerJoin(themes, eq(photos.themeId, themes.id))
		.where(revealedPhotos(now))
		.groupBy(photos.id);

	const weekly = await db
		.select({
			photoId: weeklyVotes.photoId,
			themeId: weeklyVotes.themeId,
			voteDay: weeklyVotes.voteDay,
			points: sql<number>`sum(${weeklyVotes.points})::int`,
			firsts: sql<number>`count(*) filter (where ${weeklyVotes.points} = 3)::int`
		})
		.from(weeklyVotes)
		.groupBy(weeklyVotes.photoId, weeklyVotes.themeId, weeklyVotes.voteDay);

	const badges = new Map<number, 'day' | 'week'>();
	for (const id of dailyWinners(daily.map((r) => ({ ...r, group: groupKey(r) })))) {
		badges.set(id, 'day');
	}
	const revealedWeeks = weekly.filter((r) => isRevealed(r.voteDay, now));
	for (const id of weeklyWinners(
		revealedWeeks.map((r) => ({ ...r, group: `${r.themeId}:${r.voteDay}` }))
	)) {
		badges.set(id, 'week');
	}
	return badges;
}

/** So viele Wochen pro Seite; ältere lädt «Weitere Wochen». */
const WOW_WEEKS = 4;

/**
 * Galerie: die schönsten enthüllten Fotos aller Themen (siehe wow.ts),
 * nach Woche gruppiert, neueste Woche zuerst.
 * `before`: nur Wochen vor diesem Montag (zum Nachladen).
 */
export async function getWowGallery(viewerId: number, now: Date, before?: string) {
	const badges = await getWinners(now);

	const hidden = await hiddenThemeIds(viewerId);

	// Kandidaten: Sieger und gut bewertete Fotos
	const stats = await db
		.select({
			id: photos.id,
			day: photos.day,
			average: sql<number | null>`avg(${votes.stars})::float`,
			votes: sql<number>`count(${votes.stars})::int`
		})
		.from(photos)
		.leftJoin(votes, eq(votes.photoId, photos.id))
		.innerJoin(themes, eq(photos.themeId, themes.id))
		.where(and(revealedPhotos(now), hidden.length ? notInArray(photos.themeId, hidden) : undefined))
		.groupBy(photos.id);
	const candidates = stats.filter((r) => isWow({ ...r, badge: badges.get(r.id) ?? null }));

	const weeks = [...new Set(candidates.map((c) => weekStart(c.day)))]
		.filter((w) => !before || w < before)
		.sort()
		.reverse();
	const shown = new Set(weeks.slice(0, WOW_WEEKS));
	const ids = candidates.filter((c) => shown.has(weekStart(c.day))).map((c) => c.id);
	if (ids.length === 0) return { weeks: [], more: null };

	const rows = await db
		.select({ ...photoColumns, themeTitle: themes.title })
		.from(photos)
		.innerJoin(users, eq(photos.userId, users.id))
		.innerJoin(themes, eq(photos.themeId, themes.id))
		.where(inArray(photos.id, ids));
	const titles = new Map(rows.map((r) => [r.themeId, r.themeTitle]));
	const decorated = (await decorate(rows, viewerId, now)).map((p) => ({
		...p,
		badge: badges.get(p.id) ?? null,
		theme: { id: p.themeId, title: titles.get(p.themeId) ?? '' }
	}));
	return {
		weeks: groupByWeek(decorated),
		more: weeks.length > WOW_WEEKS ? weeks[WOW_WEEKS - 1] : null
	};
}

/** Darf der User dieses Foto sehen? */
export async function canSeePhoto(photo: Photo, user: User, now: Date) {
	if (!(await canSeeTheme(photo.themeId, user))) return false;
	return photo.userId === user.id || user.role === 'admin' || isPhotoPublic(photo.day, now);
}

/** Darf der User dieses Foto jetzt mit Sternen bewerten? */
export async function canVote(photo: Photo, user: User, themeSchedule: ThemeSchedule, now: Date) {
	if (photo.userId === user.id) return false;
	if (openVoting(themeSchedule, now)?.day !== photo.day) return false;
	return isMember(photo.themeId, user.id);
}

export async function castVote(photoId: number, voterId: number, stars: number) {
	await db
		.insert(votes)
		.values({ photoId, voterId, stars })
		.onConflictDoUpdate({
			target: [votes.photoId, votes.voterId],
			set: { stars, createdAt: sql`now()` }
		});
}
