import { error, json } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { RELEASE_NEWS } from '#lib/neuigkeiten.ts';
import { db } from '#lib/server/db.ts';
import { users } from '#lib/server/schema.ts';
import type { RequestHandler } from './$types';

/** «Was ist neu» wurde angezeigt: { version } – danach erscheint es nicht mehr. */
export const POST: RequestHandler = async ({ request, locals }) => {
	const { version } = await request.json().catch(() => ({}));
	if (typeof version !== 'string' || !RELEASE_NEWS[version]) error(400);
	await db.update(users).set({ seenRelease: version }).where(eq(users.id, locals.user!.id));
	return json({ ok: true });
};
