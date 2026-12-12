import { error, fail, redirect } from '@sveltejs/kit';
import { canInvite } from '#lib/invite-rules.ts';
import { themePhase } from '#lib/schedule.ts';
import { getThemeGallery } from '#lib/server/theme-gallery.ts';
import { themeTasks } from '#lib/server/theme-status.ts';
import { themeTabs } from '#lib/server/theme-tabs.ts';
import { chatUnread, themeChat } from '#lib/server/chat.ts';
import { themeCovers } from '#lib/server/covers.ts';
import { endRound, getCurrentRound, startManualRound } from '#lib/server/feedback.ts';
import { pushInvitationsSoon } from '#lib/server/invitations.ts';
import type { Theme, User } from '#lib/server/schema.ts';
import { addInvitations, invitablePeople, isAllowed } from '#lib/server/theme-access.ts';
import { now } from '#lib/server/time.ts';
import { uploaders } from '#lib/server/today.ts';
import {
	canManageTheme,
	endTheme,
	getMembership,
	getPhase,
	getTheme,
	isMember,
	joinTheme,
	leaveTheme,
	listMembers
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
	const user = locals.user!;
	const t = now();
	const theme = await getTheme(Number(params.id), locals.user!);
	const mine = !!(await getMembership(user.id, theme.id));
	const chat = mine ? await themeChat(theme.id) : null;
	const phase = await getPhase(theme, t);
	const round = phase.kind === 'ended' ? null : await getCurrentRound(theme, t);
	return {
		cover: (await themeCovers([theme.id], user.id, t)).get(theme.id) ?? null,
		// «Wer hat schon» für das Foto des Tages
		who: mine && phase.kind === 'upload' ? await uploaders(theme.id, phase.day, user.id) : null,
		// Am Handy hat das Thema eine eigene Kopfzeile auf dem Titelbild (siehe Nav)
		canJoin: await isAllowed(theme.id, user.id),
		header: 'hidden' as const,
		chat: chat ? { id: chat.id, unread: await chatUnread(user, chat.id) } : null,
		tabs: await themeTabs(user, t),
		tasks: mine ? await themeTasks(theme, user, t) : [],
		members: await listMembers(theme.id),
		gallery: await getThemeGallery(theme, user.id, t),
		// Feedback-Runde: unter «Über dieses Thema», steuern über «⋯»
		round,
		roundActive: !!round && round.startsAt <= t,
		// Wer noch nicht eingeladen ist – nur, wenn man einladen darf
		invitable: (await mayInvite(user, theme)) ? await invitablePeople(theme.id) : null
	};
};

export const actions: Actions = {
	leave: async ({ params, locals }) => {
		await leaveTheme(Number(params.id), locals.user!.id);
		// Auf der Seite bleiben: Wer sich vertippt hat, tritt gleich wieder bei
		return { left: true };
	},
	join: async ({ params, locals }) => {
		const theme = await getTheme(Number(params.id), locals.user!);
		if (themePhase(theme, now()).kind === 'ended') return fail(400);
		// Admins können das Thema verwalten, mitmachen nur, wenn sie ausgewählt sind
		if (!(await isAllowed(theme.id, locals.user!.id))) return fail(403);
		await joinTheme(theme.id, locals.user!.id);
		// Auch aus der Themenliste: danach direkt das Thema zeigen
		redirect(303, `/themen/${theme.id}`);
	},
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
