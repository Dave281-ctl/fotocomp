import { fail } from '@sveltejs/kit';
import { and, desc, eq, gt } from 'drizzle-orm';
import { db } from '#lib/server/db.ts';
import { removeDevice, sendPush } from '#lib/server/push.ts';
import { pushLog, pushSubscriptions, users } from '#lib/server/schema.ts';
import type { Actions, PageServerLoad } from './$types';

const DAYS = [1, 7, 30];

export const load: PageServerLoad = async ({ url }) => {
	const person = Number(url.searchParams.get('person')) || null;
	const days = DAYS.includes(Number(url.searchParams.get('tage')))
		? Number(url.searchParams.get('tage'))
		: 7;
	const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
	const log = await db
		.select({
			id: pushLog.id,
			at: pushLog.createdAt,
			name: users.name,
			device: pushLog.device,
			kind: pushLog.kind,
			title: pushLog.title,
			status: pushLog.status,
			detail: pushLog.detail,
			receivedAt: pushLog.receivedAt
		})
		.from(pushLog)
		.innerJoin(users, eq(pushLog.userId, users.id))
		.where(and(gt(pushLog.createdAt, since), person ? eq(pushLog.userId, person) : undefined))
		.orderBy(desc(pushLog.id))
		.limit(300);
	const devices = await db
		.select({
			id: pushSubscriptions.id,
			name: users.name,
			device: pushSubscriptions.device,
			since: pushSubscriptions.createdAt,
			lastSentAt: pushSubscriptions.lastSentAt,
			lastReceivedAt: pushSubscriptions.lastReceivedAt
		})
		.from(pushSubscriptions)
		.innerJoin(users, eq(pushSubscriptions.userId, users.id))
		.where(person ? eq(pushSubscriptions.userId, person) : undefined)
		.orderBy(users.name);
	const people = await db
		.select({ id: users.id, name: users.name })
		.from(users)
		.where(eq(users.disabled, false))
		.orderBy(users.name);
	return { log, devices, people, person, days, dayChoices: DAYS };
};

export const actions: Actions = {
	/** Test-Push an alle Geräte einer Person */
	test: async ({ request }) => {
		const userId = Number((await request.formData()).get('person'));
		if (!userId) return fail(400, { error: 'Bitte eine Person wählen.' });
		const reached = await sendPush(userId, {
			title: 'Fotocomp',
			body: 'Test-Mitteilung vom Admin. Du musst nichts tun. 📸',
			url: '/profil/mitteilungen',
			tag: 'test',
			kind: 'test'
		});
		return { tested: reached };
	},
	/** Gerät von Hand entfernen (z.B. alte Anmeldung nach Neuinstallation) */
	remove: async ({ request, locals }) => {
		const id = Number((await request.formData()).get('id'));
		if (!id || !(await removeDevice(id, `von Hand entfernt (${locals.user!.name})`)))
			return fail(404, { error: 'Dieses Gerät gibt es nicht mehr.' });
		return { removed: true };
	}
};
