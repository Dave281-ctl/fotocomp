import { error, json } from '@sveltejs/kit';
import { answerInvitation } from '#lib/server/invitations.ts';
import type { RequestHandler } from './$types';

/** Einladung zu einem Thema beantworten: { themeId, accept } */
export const POST: RequestHandler = async ({ request, locals }) => {
	const { themeId, accept } = await request.json().catch(() => ({}));
	if (!Number.isInteger(themeId) || typeof accept !== 'boolean') error(400);
	if (!(await answerInvitation(themeId, locals.user!.id, accept))) error(404);
	return json({ ok: true });
};
