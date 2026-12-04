import { error, fail, redirect } from '@sveltejs/kit';
import { canInvite } from '#lib/invite-rules.ts';
import { endRound, getCurrentRound, startManualRound } from '#lib/server/feedback.ts';
import { pushInvitationsSoon } from '#lib/server/invitations.ts';
import type { Theme, User } from '#lib/server/schema.ts';
import { addInvitations, invitablePeople } from '#lib/server/theme-access.ts';
import { now } from '#lib/server/time.ts';
import {
	canManageTheme,
	endTheme,
	getTheme,
	isMember,
	listMembers,
	themePhase
} from '#lib/server/themes.ts';
import type { Actions, PageServerLoad } from './$types';

/** Darf diese Person gerade weitere Leute zum Thema einladen? */
async function mayInvite(user: User, theme: Theme) {
	return canInvite(user, theme, {
		isMember: await isMember(theme.id, user.id),
		isOpen: themePhase(theme, now()).kind !== 'ended'
	});
}

export const load: PageServerLoad = async ({ params, locals }) => {
	const theme = await getTheme(Number(params.id), locals.user!);
	const t = now();
	const ended = themePhase(theme, t).kind === 'ended';
	const round = ended ? null : await getCurrentRound(theme, t);
	return {
		round,
		roundActive: !!round && round.startsAt <= t,
		ended,
		members: await listMembers(theme.id),
		// Wer noch nicht eingeladen ist – nur, wenn man einladen darf
		invitable: (await mayInvite(locals.user!, theme)) ? await invitablePeople(theme.id) : null
	};
};

export const actions: Actions = {
	invite: async ({ params, request, locals }) => {
		const theme = await getTheme(Number(params.id), locals.user!);
		if (!(await mayInvite(locals.user!, theme))) error(403);
		const people = (await request.formData()).getAll('people').map(Number);
		const invited = await addInvitations(theme.id, people, locals.user!.id);
		if (!invited) return fail(400, { inviteError: 'Bitte mindestens eine Person ankreuzen.' });
		pushInvitationsSoon(now());
		return { invited };
	},
	startRound: async ({ params, request, locals }) => {
		const theme = await getTheme(Number(params.id), locals.user!);
		if (!canManageTheme(locals.user!, theme)) error(403);
		const hours = Math.min(168, Math.max(1, Number((await request.formData()).get('hours')) || 24));
		await startManualRound(theme.id, hours);
	},
	endRound: async ({ params, request, locals }) => {
		const theme = await getTheme(Number(params.id), locals.user!);
		if (!canManageTheme(locals.user!, theme)) error(403);
		const round = await getCurrentRound(theme, now());
		const id = Number((await request.formData()).get('roundId'));
		if (round?.id === id) await endRound(id);
		else return fail(400);
	},
	end: async ({ params, locals }) => {
		const theme = await getTheme(Number(params.id), locals.user!);
		if (!canManageTheme(locals.user!, theme)) error(403);
		await endTheme(theme.id);
		redirect(303, '/themen');
	}
};
