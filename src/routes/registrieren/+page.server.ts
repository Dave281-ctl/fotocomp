import { fail, redirect } from '@sveltejs/kit';
import { count, eq } from 'drizzle-orm';
import { registrationOpen, registrationView } from '#lib/registration-rules.ts';
import { findInvitation, isValidEmail, normalizeEmail, sendLoginLink } from '#lib/server/auth.ts';
import { UserError } from '#lib/server/errors.ts';
import { db } from '#lib/server/db.ts';
import { users } from '#lib/server/schema.ts';
import { getSettings } from '#lib/server/settings.ts';
import type { Actions, PageServerLoad } from './$types';

/** Einladung prüfen und schauen, ob man sich (auch ohne Einladung) registrieren darf. */
async function registrationAccess(inviteToken: string | null) {
	const invite = inviteToken ? await findInvitation(inviteToken) : null;
	const [{ total }] = await db.select({ total: count() }).from(users);
	const { registration } = await getSettings();
	const open = registrationOpen(registration, total);
	return { invite, open, allowed: !!invite || open };
}

export const load: PageServerLoad = async ({ locals, url }) => {
	const token = url.searchParams.get('einladung');
	if (locals.user && !token) redirect(303, '/');
	const { invite, open } = await registrationAccess(token);
	const view = registrationView({
		loggedIn: !!locals.user,
		hasToken: !!token,
		inviteValid: !!invite,
		open
	});
	return {
		view,
		open,
		inviteToken: invite ? token : null,
		inviterName: invite?.inviterName ?? null,
		inviteEmail: invite?.invitation.email ?? null
	};
};

export const actions: Actions = {
	default: async ({ request }) => {
		const form = await request.formData();
		const name = String(form.get('name') ?? '').trim();
		const email = normalizeEmail(String(form.get('email') ?? ''));
		const inviteToken = String(form.get('einladung') ?? '') || null;

		if (name.length < 2 || name.length > 40) {
			return fail(400, { name, email, error: 'Bitte einen Namen mit 2–40 Zeichen.' });
		}
		if (!isValidEmail(email)) {
			return fail(400, { name, email, error: 'Bitte eine gültige E-Mail-Adresse.' });
		}

		const { invite, allowed } = await registrationAccess(inviteToken);
		if (!allowed) {
			const error = inviteToken
				? 'Diese Einladung ist abgelaufen oder wurde schon benutzt. Bitte um eine neue.'
				: 'Registrierung nur mit Einladung.';
			return fail(403, { name, email, error });
		}

		const [existing] = await db.select().from(users).where(eq(users.email, email));
		try {
			if (!existing) {
				await sendLoginLink({ email, name, invitationId: invite?.invitation.id }, true);
			} else if (!existing.disabled) {
				// Bereits registriert: einfach einen Login-Link schicken.
				await sendLoginLink({ email, userId: existing.id });
			}
		} catch (e) {
			if (e instanceof UserError) return fail(e.status, { name, email, error: e.message });
			throw e;
		}
		return { sent: true, email };
	}
};
