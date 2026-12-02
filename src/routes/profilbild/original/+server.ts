import { readFile } from 'node:fs/promises';
import { error } from '@sveltejs/kit';
import { avatarOriginalFile } from '#lib/server/avatars.ts';
import type { RequestHandler } from './$types';

/** Kopie des eigenen Original-Profilbilds, zum Wählen des Ausschnitts (nur die eigene). */
export const GET: RequestHandler = async ({ locals }) => {
	const image = await readFile(avatarOriginalFile(locals.user!.id)).catch(() => null);
	if (!image) error(404);
	return new Response(new Uint8Array(image), {
		headers: { 'content-type': 'image/webp', 'cache-control': 'private, no-cache' }
	});
};
