/**
 * Profilbilder: pro Person ein quadratisches WebP ohne Metadaten unter
 * photos/avatars/<userId>_<version>.webp. Der Dateiname genügt, die Datenbank
 * bleibt unberührt. Ein neues Bild erhält eine neue Version und damit eine neue Adresse.
 */
import { mkdir, readdir, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { config } from './config.ts';
import { prepareImage, UnsupportedImageError } from './convert.ts';
import { UserError } from './errors.ts';

/** Kantenlänge in px (grösste Anzeige 72 px, scharf auch auf 3x-Displays). */
const SIZE = 320;
const MAX_MB = 30;

const avatarsDir = () => path.resolve(config.dataDir, 'photos', 'avatars');

/** Nur Ziffern in beiden Teilen: so kann die Adresse nie aus dem Ordner hinausführen. */
const FILE = /^(\d+)_(\d+)\.webp$/;

export function avatarFile(id: string, version: string): string | null {
	const name = `${id}_${version}.webp`;
	return FILE.test(name) ? path.join(avatarsDir(), name) : null;
}

async function listFiles() {
	const names = await readdir(avatarsDir()).catch((e: NodeJS.ErrnoException) => {
		if (e.code === 'ENOENT') return []; // noch kein Profilbild hochgeladen
		throw e;
	});
	return names.flatMap((name) => {
		const match = FILE.exec(name);
		return match ? [{ name, userId: Number(match[1]), version: Number(match[2]) }] : [];
	});
}

/** Version des Profilbilds pro User-ID (nur Personen mit Profilbild). */
export async function avatarVersions(): Promise<Record<number, number>> {
	const versions: Record<number, number> = {};
	for (const f of await listFiles()) {
		versions[f.userId] = Math.max(versions[f.userId] ?? 0, f.version);
	}
	return versions;
}

/** Speichert ein Profilbild (mittiger quadratischer Ausschnitt) und ersetzt das bisherige. */
export async function saveAvatar(userId: number, file: File) {
	if (file.size === 0) throw new UserError('Bitte ein Bild auswählen.');
	if (file.size > MAX_MB * 1024 * 1024) {
		throw new UserError(`Das Bild ist grösser als ${MAX_MB} MB.`);
	}
	let webp: Buffer;
	try {
		const { image } = await prepareImage(Buffer.from(await file.arrayBuffer()));
		webp = await image
			.resize({ width: SIZE, height: SIZE, fit: 'cover' })
			.flatten({ background: '#fff' })
			.webp({ quality: 85 })
			.toBuffer();
	} catch (e) {
		if (e instanceof UnsupportedImageError) throw new UserError(e.message);
		console.error('Profilbild konnte nicht gelesen werden:', e);
		throw new UserError('Diese Datei konnte nicht als Bild gelesen werden.');
	}

	const previous = (await listFiles()).filter((f) => f.userId === userId);
	const version = Math.max(Date.now(), ...previous.map((f) => f.version + 1));
	await mkdir(avatarsDir(), { recursive: true });
	// Erst fertig schreiben, dann umbenennen: nie ein halbes Bild ausliefern
	const target = path.join(avatarsDir(), `${userId}_${version}.webp`);
	await writeFile(`${target}.tmp`, webp);
	await rename(`${target}.tmp`, target);
	await removeFiles(previous);
}

export async function deleteAvatars(userIds: number[]) {
	await removeFiles((await listFiles()).filter((f) => userIds.includes(f.userId)));
}

async function removeFiles(files: { name: string }[]) {
	await Promise.all(files.map((f) => rm(path.join(avatarsDir(), f.name), { force: true })));
}
