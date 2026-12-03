/** Einladungen zu Themen «nur für Einzelne»: annehmen oder ablehnen. */
import { and, eq, isNull, sql } from 'drizzle-orm';
import { isThemeOpen, rhythmLabel } from '../schedule.ts';
import type { ThemeInvitation } from '../types.ts';
import { db } from './db.ts';
import { themeAccess, themeMembers, themes, users } from './schema.ts';
import { joinTheme } from './themes.ts';

const pending = (userId: number) =>
	and(
		eq(themeAccess.userId, userId),
		isNull(themeAccess.answer),
		eq(themes.restricted, true),
		sql`not exists (select 1 from ${themeMembers} where ${themeMembers.themeId} = ${themes.id} and ${themeMembers.userId} = ${userId} and ${themeMembers.leftAt} is null)`
	);

/** Noch nicht beantwortete Einladungen zu laufenden oder geplanten Themen. */
export async function pendingInvitations(userId: number, t: Date): Promise<ThemeInvitation[]> {
	const rows = await db
		.select({ theme: themes, by: users.name })
		.from(themeAccess)
		.innerJoin(themes, eq(themeAccess.themeId, themes.id))
		.leftJoin(users, eq(themes.createdBy, users.id))
		.where(pending(userId))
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
