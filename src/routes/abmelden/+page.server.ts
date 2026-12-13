import { redirect } from '@sveltejs/kit';
import { SESSION_COOKIE, deleteSession, safeRedirect } from '#lib/server/auth.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => redirect(303, '/profil');

export const actions: Actions = {
	default: async ({ cookies, request }) => {
		const token = cookies.get(SESSION_COOKIE);
		if (token) await deleteSession(token);
		cookies.delete(SESSION_COOKIE, { path: '/' });
		// z.B. zurück zum Einladungslink, wenn auf einem fremden Gerät jemand angemeldet war
		const weiter = (await request.formData()).get('weiter');
		redirect(303, typeof weiter === 'string' && weiter ? safeRedirect(weiter) : '/login');
	}
};
