import { eq } from 'drizzle-orm';
import { resolveChatNotify, type ChatNotifyPrefs } from '#lib/chat-rules.ts';
import { NOTIFY_KINDS, resolvePrefs, resolveQuiet, type NotifyPrefs } from '#lib/notify.ts';
import { db } from '#lib/server/db.ts';
import { pushSubscriptions, users } from '#lib/server/schema.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const u = locals.user!;
	const devices = await db
		.select({
			endpoint: pushSubscriptions.endpoint,
			device: pushSubscriptions.device,
			lastReceivedAt: pushSubscriptions.lastReceivedAt
		})
		.from(pushSubscriptions)
		.where(eq(pushSubscriptions.userId, u.id));
	return {
		prefs: resolvePrefs(u.notify, u.emailNotifications),
		chat: resolveChatNotify(u.chatNotify),
		quiet: resolveQuiet(u.quiet),
		isAdmin: u.role === 'admin',
		devices
	};
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const form = await request.formData();
		const prefs = {} as NotifyPrefs;
		for (const { key } of NOTIFY_KINDS) {
			prefs[key] = { push: form.has(`${key}.push`), mail: form.has(`${key}.mail`) };
		}
		const theme = String(form.get('chat.theme'));
		const chat: ChatNotifyPrefs = {
			direct: form.has('chat.direct'),
			mentions: form.has('chat.mentions'),
			replies: form.has('chat.replies'),
			theme: theme === 'all' || theme === 'off' ? theme : 'mentions'
		};
		const quiet = resolveQuiet({
			on: form.has('quiet.on'),
			from: Number(form.get('quiet.from')),
			until: Number(form.get('quiet.until')),
			urgent: form.has('quiet.urgent')
		});
		await db
			.update(users)
			.set({ notify: prefs, chatNotify: chat, quiet })
			.where(eq(users.id, locals.user!.id));
		return { saved: true };
	}
};
