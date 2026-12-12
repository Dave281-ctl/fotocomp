import { error, json } from '@sveltejs/kit';
import { markReceived } from '#lib/server/push.ts';
import type { RequestHandler } from './$types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * Der Service Worker meldet: Mitteilung angekommen. { receipt }
 * Ohne Anmeldung erreichbar (die Sitzung kann abgelaufen sein) – die zufällige
 * Kennung gilt nur für diese eine Mitteilung und verrät nichts.
 */
export const POST: RequestHandler = async ({ request }) => {
	const { receipt } = await request.json().catch(() => ({}));
	if (typeof receipt !== 'string' || !UUID.test(receipt)) error(400);
	await markReceived(receipt);
	return json({ ok: true });
};
