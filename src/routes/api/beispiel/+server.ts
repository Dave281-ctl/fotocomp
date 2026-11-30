import { error } from '@sveltejs/kit';
import { apiCall } from '#lib/server/api.ts';
import {
	demoStatus,
	demoSummary,
	requireBeta,
	startLoading,
	startRemoving
} from '#lib/server/demo/index.ts';
import { backToMe, viewAs } from '#lib/server/demo/view-as.ts';
import type { RequestHandler } from './$types';

/** Stand der Beispieldaten (nur Beta, nur Admins). */
export const GET: RequestHandler = async ({ locals }) => {
	if (locals.user!.role !== 'admin') error(403);
	return apiCall(async () => {
		requireBeta();
		return { status: demoStatus(), summary: await demoSummary() };
	});
};

/**
 * { action: 'laden', joinMe } · { action: 'entfernen' } ·
 * { action: 'ansehen', userId } · { action: 'zurueck' }
 */
export const POST: RequestHandler = async ({ request, locals, cookies }) => {
	const user = locals.user!;
	const body = await request.json().catch(() => ({}));
	return apiCall(async () => {
		requireBeta();
		// Zurück geht auch als Beispielperson (die ist kein Admin)
		if (body.action === 'zurueck') {
			await backToMe(cookies);
			return { ok: true };
		}
		if (user.role !== 'admin') error(403);
		if (body.action === 'laden') startLoading(user, body.joinMe === true);
		else if (body.action === 'entfernen') await startRemoving();
		else if (body.action === 'ansehen') await viewAs(cookies, user, Number(body.userId));
		else error(400);
		return { ok: true };
	});
};
