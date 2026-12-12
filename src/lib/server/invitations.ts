/** Einladungen zu Themen «nur für Einzelne»: annehmen oder ablehnen. */
import { and, eq, isNotNull, isNull, sql, type AnyColumn } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { isQuietHour } from '../notify.ts';
import { isThemeOpen, rhythmLabel, zurichParts } from '../schedule.ts';
import type { ThemeInvitation } from '../types.ts';
import { db } from './db.ts';
import { sendPush, usersWithPush } from './push.ts';
import { notificationsSent, themeAccess, themeMembers, themes, users } from './schema.ts';
import { joinTheme } from './themes.ts';

/** Noch offene Einladungen (Abfrage auf `themeAccess` mit `themes`). */
const open = () =>
	and(
		isNull(themeAccess.answer),
		eq(themes.restricted, true),
		sql`not exists (select 1 from ${themeMembers} where ${themeMembers.themeId} = ${themes.id} and ${themeMembers.userId} = ${themeAccess.userId} and ${themeMembers.leftAt} is null)`
	);

/** Wer eingeladen hat; bei älteren Einladungen, wer das Thema erstellt hat. */
const invitedBy = (id: AnyColumn) =>
	sql`${id} = coalesce(${themeAccess.invitedBy}, ${themes.createdBy})`;

/** Noch nicht beantwortete Einladungen zu laufenden oder geplanten Themen. */
export async function pendingInvitations(userId: number, t: Date): Promise<ThemeInvitation[]> {
	const rows = await db
		.select({ theme: themes, by: users.name })
		.from(themeAccess)
		.innerJoin(themes, eq(themeAccess.themeId, themes.id))
		.leftJoin(users, invitedBy(users.id))
		.where(and(eq(themeAccess.userId, userId), open()))
		.orderBy(themes.id);
	return rows
		.filter(({ theme }) => isThemeOpen(theme, t))
		.map(({ theme, by }) => ({
			themeId: theme.id,
			title: theme.title,
			by,
			summary: rhythmLabel(theme.rhythm)
		}));
}

/** Liefert false, wenn die Person gar nicht eingeladen ist. */
export async function answerInvitation(themeId: number, userId: number, accept: boolean) {
	const [row] = await db
		.update(themeAccess)
		.set({ answer: accept ? 'accepted' : 'declined' })
		.where(and(eq(themeAccess.themeId, themeId), eq(themeAccess.userId, userId)))
		.returning();
	if (!row) return false;
	if (accept) await joinTheme(themeId, userId);
	return true;
}

/**
 * Push an neu Eingeladene, einmal pro Person und Thema. Läuft gleich nach dem
 * Speichern und regelmässig in jobs.ts: So kommt während der Nachtruhe Verpasstes am Morgen.
 */
export async function pushInvitations(t: Date) {
	if (isQuietHour(zurichParts(t).hour)) return;
	const inviter = alias(users, 'inviter');
	const rows = await db
		.select({ userId: themeAccess.userId, theme: themes, by: inviter.name })
		.from(themeAccess)
		.innerJoin(themes, eq(themeAccess.themeId, themes.id))
		.innerJoin(users, eq(themeAccess.userId, users.id))
		.leftJoin(inviter, invitedBy(inviter.id))
		.where(and(open(), eq(users.disabled, false), isNotNull(users.onboardedAt)));
	const invited = rows.filter(({ theme }) => isThemeOpen(theme, t));
	const withPush = await usersWithPush([...new Set(invited.map((r) => r.userId))]);
	for (const { userId, theme, by } of invited) {
		if (!withPush.has(userId)) continue;
		const key = `push:invite:${theme.id}:${userId}`;
		const claimed = await db
			.insert(notificationsSent)
			.values({ key, sentAt: t })
			.onConflictDoNothing()
			.returning({ key: notificationsSent.key });
		if (claimed.length === 0) continue;
		await sendPush(userId, {
			title: by ? `${by} lädt dich ein` : 'Du bist eingeladen',
			body: `${theme.title} · ${rhythmLabel(theme.rhythm)}`,
			url: '/',
			tag: `einladung-${theme.id}`,
			kind: 'einladung'
		}).catch((e) => console.error('Push:', e));
	}
}

/** Im Hintergrund senden: Das Speichern eines Themas wartet nicht darauf. */
export function pushInvitationsSoon(t: Date) {
	void pushInvitations(t).catch((e) => console.error('Einladungen:', e));
}
