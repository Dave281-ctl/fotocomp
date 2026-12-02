import { readFile } from 'node:fs/promises';
import { error } from '@sveltejs/kit';
import { avatarFile } from '#lib/server/avatars.ts';
import type { RequestHandler } from './$types';

/** Profilbild einer Person (nur für Angemeldete, siehe hooks.server.ts). */
export const GET: RequestHandler = async ({ params }) => {
	const file = avatarFile(params.id, params.version);
	const image = file && (await readFile(file).catch(() => null));
	if (!image) error(404);
	return new Response(new Uint8Array(image), {
		headers: {
			'content-type': 'image/webp',
			// Jedes neue Bild erhält eine neue Version, daher dauerhaft cachebar.
			'cache-control': 'private, max-age=31536000, immutable'
		}
	});
};
