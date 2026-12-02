/**
 * Profilbilder: pro Person ein quadratisches WebP ohne Metadaten unter
 * photos/avatars/<userId>_<version>.webp. Der Dateiname genügt, die Datenbank
 * bleibt unberührt. Ein neues Bild erhält eine neue Version und damit eine neue Adresse.
 *
 * Damit man den Ausschnitt später neu wählen kann, liegt daneben eine verkleinerte
 * Kopie des Originals (photos/avatars/original/<userId>.webp) und der gewählte
 * Ausschnitt (…/<userId>.json, in Pixeln dieser Kopie).
 */
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { config } from './config.ts';
import { prepareImage, UnsupportedImageError } from './convert.ts';
import { UserError } from './errors.ts';

/** Kantenlänge in px (grösste Anzeige 72 px, scharf auch auf 3x-Displays). */
const SIZE = 320;
/** Längste Seite der aufbewahrten Kopie des Originals. */
const ORIGINAL_MAX = 1600;
/** Kleinster Ausschnitt in px der Kopie (höchstens so stark zoomen). */
const MIN_CROP = 64;
const MAX_MB = 30;

export type AvatarCrop = { left: number; top: number; size: number };
export type AvatarOriginal = AvatarCrop & { width: number; height: number };

const avatarsDir = () => path.resolve(config.dataDir, 'photos', 'avatars');
const originalsDir = () => path.join(avatarsDir(), 'original');
const originalFile = (userId: number) => path.join(originalsDir(), `${userId}.webp`);
const cropFile = (userId: number) => path.join(originalsDir(), `${userId}.json`);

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

/**
 * Speichert ein Profilbild und ersetzt das bisherige. Zuerst gilt ein mittiger
 * quadratischer Ausschnitt; mit `cropAvatar` lässt er sich danach anpassen.
 */
export async function saveAvatar(userId: number, file: File) {
	if (file.size === 0) throw new UserError('Bitte ein Bild auswählen.');
	if (file.size > MAX_MB * 1024 * 1024) {
		throw new UserError(`Das Bild ist grösser als ${MAX_MB} MB.`);
	}
	let original: Buffer;
	try {
		const { image } = await prepareImage(Buffer.from(await file.arrayBuffer()));
		original = await image
			.resize({
				width: ORIGINAL_MAX,
				height: ORIGINAL_MAX,
				fit: 'inside',
				withoutEnlargement: true
			})
			.flatten({ background: '#fff' })
			.webp({ quality: 90 })
			.toBuffer();
	} catch (e) {
		if (e instanceof UnsupportedImageError) throw new UserError(e.message);
		console.error('Profilbild konnte nicht gelesen werden:', e);
		throw new UserError('Diese Datei konnte nicht als Bild gelesen werden.');
	}

	const { width = 0, height = 0 } = await sharp(original).metadata();
	const size = Math.min(width, height);
	const crop = {
		left: Math.floor((width - size) / 2),
		top: Math.floor((height - size) / 2),
		size
	};
	await mkdir(originalsDir(), { recursive: true });
	await writeAtomic(originalFile(userId), original);
	await writeCropped(userId, original, crop);
}

/** Wählt einen neuen Ausschnitt aus der aufbewahrten Kopie des Originals. */
export async function cropAvatar(userId: number, crop: AvatarCrop) {
	const original = await readFile(originalFile(userId)).catch(() => null);
	if (!original) {
		throw new UserError('Für dieses Profilbild fehlt das Original. Bitte neu hochladen.');
	}
	const { width = 0, height = 0 } = await sharp(original).metadata();
	await writeCropped(userId, original, fitCrop(crop, width, height));
}

/** Kopie des Originals samt aktuellem Ausschnitt – `null`, wenn keine vorhanden ist. */
export async function avatarOriginal(userId: number): Promise<AvatarOriginal | null> {
	const [original, json] = await Promise.all([
		readFile(originalFile(userId)).catch(() => null),
		readFile(cropFile(userId), 'utf8').catch(() => null)
	]);
	if (!original || !json) return null;
	const { width = 0, height = 0 } = await sharp(original).metadata();
	return { ...fitCrop(JSON.parse(json) as AvatarCrop, width, height), width, height };
}

export const avatarOriginalFile = originalFile;

/** Ganze Pixel, quadratisch und vollständig innerhalb des Bildes. */
export function fitCrop(crop: AvatarCrop, width: number, height: number): AvatarCrop {
	const max = Math.min(width, height);
	const num = (n: unknown, fallback: number) =>
		typeof n === 'number' && Number.isFinite(n) ? Math.round(n) : fallback;
	const size = Math.min(max, Math.max(Math.min(MIN_CROP, max), num(crop.size, max)));
	const clamp = (n: number, limit: number) => Math.min(Math.max(0, n), limit - size);
	return {
		left: clamp(num(crop.left, (width - size) / 2), width),
		top: clamp(num(crop.top, (height - size) / 2), height),
		size
	};
}

/** Schneidet aus, speichert als neue Version und entfernt die bisherige. */
async function writeCropped(userId: number, original: Buffer, crop: AvatarCrop) {
	const webp = await sharp(original)
		.extract({ left: crop.left, top: crop.top, width: crop.size, height: crop.size })
		.resize({ width: SIZE, height: SIZE })
		.webp({ quality: 85 })
		.toBuffer();

	const previous = (await listFiles()).filter((f) => f.userId === userId);
	const version = Math.max(Date.now(), ...previous.map((f) => f.version + 1));
	await writeAtomic(path.join(avatarsDir(), `${userId}_${version}.webp`), webp);
	await writeAtomic(cropFile(userId), JSON.stringify(crop));
	await removeFiles(previous);
}

/** Erst fertig schreiben, dann umbenennen: nie eine halbe Datei ausliefern. */
async function writeAtomic(target: string, data: Buffer | string) {
	await mkdir(path.dirname(target), { recursive: true });
	await writeFile(`${target}.tmp`, data);
	await rename(`${target}.tmp`, target);
}

export async function deleteAvatars(userIds: number[]) {
	await removeFiles((await listFiles()).filter((f) => userIds.includes(f.userId)));
	await Promise.all(
		userIds.flatMap((id) => [
			rm(originalFile(id), { force: true }),
			rm(cropFile(id), { force: true })
		])
	);
}

async function removeFiles(files: { name: string }[]) {
	await Promise.all(files.map((f) => rm(path.join(avatarsDir(), f.name), { force: true })));
}
