import { fail } from '@sveltejs/kit';
import { adminRetention } from '#lib/chat-rules.ts';
import { applyAdminRetention } from '#lib/server/chat.ts';
import { config } from '#lib/server/config.ts';
import { demoStatus, demoSummary } from '#lib/server/demo/index.ts';
import { UserError } from '#lib/server/errors.ts';
import { getSettings, setSetting } from '#lib/server/settings.ts';
import { formatWhen } from '#lib/schedule.ts';
import { CHECK_HOUR, describeSetup, triggerUpdate, updateStatus } from '#lib/server/updater.ts';
import { UPDATE_POLICIES, type UpdatePolicy } from '#lib/server/version.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const update = await updateStatus();
	return {
		settings: await getSettings(),
		update,
		setupText: describeSetup(update.setup),
		checked: formatWhen(update.checkedAt, new Date()),
		checkHour: `${String(CHECK_HOUR).padStart(2, '0')}:00`,
		// Nur auf der Beta-Instanz: Beispieldaten
		demo: config.channel === 'beta' ? { summary: await demoSummary(), status: demoStatus() } : null
	};
};

export const actions: Actions = {
	general: async ({ request }) => {
		const form = await request.formData();
		await setSetting('registration', form.get('registration') === 'invite' ? 'invite' : 'open');
		await setSetting('themeCreation', form.get('themeCreation') === 'all' ? 'all' : 'admins');
		return { saved: 'general' };
	},

	chat: async ({ request }) => {
		const days = adminRetention(String((await request.formData()).get('chatRetentionDays')));
		await setSetting('chatRetentionDays', String(days));
		await applyAdminRetention(days);
		return { saved: 'chat' };
	},

	policy: async ({ request }) => {
		const policy = String((await request.formData()).get('updatePolicy')) as UpdatePolicy;
		if (!UPDATE_POLICIES.includes(policy)) return fail(400);
		await setSetting('updatePolicy', policy);
		return { saved: 'policy' };
	},

	/** Jetzt bei GitHub nach einer neuen Version fragen. */
	check: async () => {
		const status = await updateStatus(true);
		return {
			checked: status.checkFailed ? 'failed' : status.updateAvailable ? 'found' : 'current'
		};
	},

	update: async () => {
		try {
			return { update: await triggerUpdate() };
		} catch (e) {
			if (e instanceof UserError) return fail(e.status, { updateError: e.message });
			throw e;
		}
	}
};
