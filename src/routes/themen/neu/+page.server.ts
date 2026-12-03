import { error, fail, redirect } from '@sveltejs/kit';
import { gameDay } from '#lib/schedule.ts';
import { db } from '#lib/server/db.ts';
import { themes } from '#lib/server/schema.ts';
import { parseAccess, saveAccess, selectablePeople } from '#lib/server/theme-access.ts';
import { pushInvitationsSoon } from '#lib/server/invitations.ts';
import { now } from '#lib/server/time.ts';
import { canCreateTheme, joinTheme, parseThemeForm } from '#lib/server/themes.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	if (!(await canCreateTheme(locals.user!))) error(403, 'Nur Admins dürfen Themen erstellen.');
	return {
		today: gameDay(now()),
		// Nur Admins wählen aus, wer mitmachen darf
		people: locals.user!.role === 'admin' ? await selectablePeople() : null
	};
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const user = locals.user!;
		if (!(await canCreateTheme(user))) error(403);
		const data = await request.formData();
		const { values, error: message } = parseThemeForm(data);
		const picked = user.role === 'admin' ? parseAccess(data) : null;
		const problem = message ?? picked?.error;
		if (problem) return fail(400, { values, access: picked?.access, error: problem });

		const theme = await db.transaction(async (tx) => {
			const [row] = await tx
				.insert(themes)
				.values({ ...values, createdBy: user.id })
				.returning();
			if (picked) await saveAccess(tx, row.id, user.id, picked.access);
			return row;
		});
		// Wer ein Thema erstellt, macht automatisch mit.
		await joinTheme(theme.id, user.id);
		pushInvitationsSoon(now());
		redirect(303, `/themen/${theme.id}`);
	}
};
