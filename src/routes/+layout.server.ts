import { redirect } from '@sveltejs/kit';
import { avatarVersions } from '#lib/server/avatars.ts';
import { unreadTotal } from '#lib/server/chat.ts';
import { config } from '#lib/server/config.ts';
import { BACK_COOKIE } from '#lib/server/demo/view-as.ts';
import { pendingInvitations } from '#lib/server/invitations.ts';
import { openTaskCount } from '#lib/server/theme-status.ts';
import { now } from '#lib/server/time.ts';
import { vapidPublicKey } from '#lib/server/push.ts';
import { REPO_URL } from '#lib/server/version.ts';
import { releaseNews } from '#lib/neuigkeiten.ts';
import type { LayoutServerLoad } from './$types';

/** Seiten, die auch vor Abschluss der Einführung erreichbar sind. */
const BEFORE_ONBOARDING = ['/willkommen', '/abmelden'];

export const load: LayoutServerLoad = async ({ locals, url, depends, cookies }) => {
	// Nach dem Bewerten u.ä. lässt sich der Zähler gezielt neu laden: invalidate('app:todos')
	depends('app:todos');
	const user = locals.user;
	// Neue Benutzer sehen zuerst die Einführung.
	if (user && !user.onboardedAt && !BEFORE_ONBOARDING.some((p) => url.pathname.startsWith(p))) {
		redirect(303, '/willkommen');
	}
	return {
		user: user ? { id: user.id, name: user.name, role: user.role } : null,
		theme: locals.theme,
		version: config.version,
		channel: config.channel,
		// «Als Beispielperson ansehen» (Beta): Name für das Band mit «Zurück zu mir»
		viewingAs: user?.isDemo && cookies.get(BACK_COOKIE) ? { id: user.id, name: user.name } : null,
		// Profilbilder aller Personen: Avatar.svelte sucht sich das passende heraus
		avatars: user ? await avatarVersions() : {},
		pushKey: user ? await vapidPublicKey() : null,
		chatUnread: user ? await unreadTotal(user) : 0,
		// Offene Aufgaben (Hochladen, Bewerten …) für den Zähler bei «Heute»
		openTasks: user ? await openTaskCount(user, now()) : 0,
		// Fenster «Einladung» beim Öffnen (nicht während der Einführung)
		invitations: user?.onboardedAt ? await pendingInvitations(user.id, now()) : [],
		repoUrl: REPO_URL,
		// «Was ist neu» nach einem Release: einmal pro Person (nicht als Beispielperson)
		releaseNews:
			user?.onboardedAt && !user.isDemo ? releaseNews(config.version, user.seenRelease) : null
	};
};
