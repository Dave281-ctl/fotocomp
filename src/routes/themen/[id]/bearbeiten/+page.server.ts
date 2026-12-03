import { error, fail, redirect } from '@sveltejs/kit';
import { currentAccess, parseAccess, selectablePeople } from '#lib/server/theme-access.ts';
import { pushInvitationsSoon } from '#lib/server/invitations.ts';
import { now } from '#lib/server/time.ts';
import {
	canManageTheme,
	getTheme,
	hasPhotos,
	parseThemeForm,
	updateTheme
} from '#lib/server/themes.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals }) => {
	const theme = await getTheme(Number(params.id), locals.user!);
	if (!canManageTheme(locals.user!, theme)) error(403);
	const isAdmin = locals.user!.role === 'admin';
	return {
		theme,
		rhythmLocked: await hasPhotos(theme.id),
		people: isAdmin ? await selectablePeople() : null,
		access: isAdmin ? await currentAccess(theme) : undefined
	};
};

export const actions: Actions = {
	default: async ({ request, params, locals }) => {
		const theme = await getTheme(Number(params.id), locals.user!);
		if (!canManageTheme(locals.user!, theme)) error(403);
		const data = await request.formData();
		// Mit Fotos bleibt der Rhythmus, wie er ist: Sie hängen am Tag ihrer Runde
		if (await hasPhotos(theme.id)) data.set('rhythm', theme.rhythm);
		const { values, error: message } = parseThemeForm(data);
		const picked = locals.user!.role === 'admin' ? parseAccess(data) : null;
		const problem = message ?? picked?.error;
		if (problem) return fail(400, { values, access: picked?.access, error: problem });
		await updateTheme(theme, values, now(), picked?.access);
		pushInvitationsSoon(now());
		redirect(303, `/themen/${theme.id}`);
	}
};
