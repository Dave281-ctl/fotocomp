/**
 * «Als Beispielperson ansehen» (nur Beta, nur Admins, nur Beispielpersonen):
 * Der Admin bekommt vorübergehend eine Sitzung der Beispielperson. Seine
 * eigene Sitzung wird in einem Cookie aufbewahrt; «Zurück zu mir» stellt sie
 * wieder her und beendet die Beispiel-Sitzung.
 */
import type { Cookies } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import {
	SESSION_COOKIE,
	createSession,
	deleteSession,
	setSessionCookie,
	validateSession
} from '../auth.ts';
import { db } from '../db.ts';
import { UserError } from '../errors.ts';
import { users, type User } from '../schema.ts';
import { requireBeta } from './index.ts';

export const BACK_COOKIE = 'beispiel_zurueck';

export async function viewAs(cookies: Cookies, admin: User, targetId: number) {
	requireBeta();
	if (admin.role !== 'admin') throw new UserError('Nur für Admins.', 403);
	const [target] = Number.isInteger(targetId)
		? await db
				.select()
				.from(users)
				.where(and(eq(users.id, targetId), eq(users.isDemo, true)))
		: [];
	if (!target) throw new UserError('Nur Beispielpersonen lassen sich ansehen.', 404);

	const own = cookies.get(SESSION_COOKIE);
	if (!own) throw new UserError('Keine Sitzung.', 401);
	// Schon als jemand anderes unterwegs? Dann die ursprüngliche Sitzung behalten.
	if (!cookies.get(BACK_COOKIE)) {
		cookies.set(BACK_COOKIE, own, {
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			maxAge: 12 * 3600
		});
	} else {
		await deleteSession(own);
	}
	const { token, expiresAt } = await createSession(target.id);
	setSessionCookie(cookies, token, expiresAt);
}

export async function backToMe(cookies: Cookies) {
	const back = cookies.get(BACK_COOKIE);
	const session = back ? await validateSession(back) : null;
	if (!back || !session || session.user.role !== 'admin') {
		cookies.delete(BACK_COOKIE, { path: '/' });
		throw new UserError('Die ursprüngliche Anmeldung ist abgelaufen. Bitte neu anmelden.', 401);
	}
	const current = cookies.get(SESSION_COOKIE);
	if (current && current !== back) await deleteSession(current);
	setSessionCookie(cookies, back, session.expiresAt);
	cookies.delete(BACK_COOKIE, { path: '/' });
}
