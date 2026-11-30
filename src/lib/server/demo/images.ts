/**
 * Bilder für die Beispieldaten: ~200 Fotos von Lorem Picsum (Unsplash, frei
 * nutzbar), einmal heruntergeladen und im Zwischenspeicher abgelegt:
 *   <DATA_DIR>/beispiel-cache/<n>.jpg und <n>-<grösse>.webp
 * Die Beispielfotos verweisen per Hardlink darauf – ~900 Fotos belegen so nur
 * den Platz von 200. Ohne Internet: schlichte, farbige Platzhalter.
 */
import { copyFile, link, mkdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { config } from '../config.ts';
import { THUMB_SIZES, thumbFile, originalFile } from '../photos.ts';
import { IMAGE_COUNT, imageShape } from './plan.ts';

export const cacheDir = () => path.resolve(config.dataDir, 'beispiel-cache');
const source = (n: number) => path.join(cacheDir(), `${n}.jpg`);
const thumb = (n: number, size: number) => path.join(cacheDir(), `${n}-${size}.webp`);

const exists = (file: string) =>
	stat(file).then(
		() => true,
		() => false
	);

/** Platzhalter, falls das Herunterladen nicht klappt. */
async function placeholder(n: number, width: number, height: number) {
	const hue = (n * 47) % 360;
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
		<defs><linearGradient id="g" x2="1" y2="1">
			<stop offset="0" stop-color="hsl(${hue},45%,58%)"/><stop offset="1" stop-color="hsl(${(hue + 50) % 360},40%,22%)"/>
		</linearGradient></defs>
		<rect width="100%" height="100%" fill="url(#g)"/>
		<circle cx="${width * 0.68}" cy="${height * 0.34}" r="${Math.min(width, height) * 0.11}" fill="hsl(${hue},70%,86%)" opacity=".85"/>
	</svg>`;
	return sharp(Buffer.from(svg)).jpeg({ quality: 85 }).toBuffer();
}

async function download(n: number, width: number, height: number) {
	const res = await fetch(`https://picsum.photos/seed/fotocomp-${n}/${width}/${height}.jpg`, {
		signal: AbortSignal.timeout(20_000)
	});
	if (!res.ok) throw new Error(`Picsum antwortet mit ${res.status}`);
	return Buffer.from(await res.arrayBuffer());
}

/**
 * Sorgt dafür, dass alle Bilder im Zwischenspeicher liegen.
 * Liefert, wie viele echte Fotos und wie viele Platzhalter es sind.
 */
export async function ensureImages(onProgress: (done: number) => void) {
	await mkdir(cacheDir(), { recursive: true });
	let downloaded = 0;
	let placeholders = 0;
	let offline = false;
	let done = 0;
	const queue = Array.from({ length: IMAGE_COUNT }, (_, n) => n);

	async function worker() {
		for (let n = queue.shift(); n !== undefined; n = queue.shift()) {
			const { width, height } = imageShape(n);
			if (!(await exists(thumb(n, THUMB_SIZES.at(-1)!)))) {
				let buffer: Buffer;
				try {
					// Nach dem ersten Fehlschlag nicht mehr versuchen (offline)
					if (offline) throw new Error('offline');
					buffer = await download(n, width, height);
					downloaded++;
				} catch {
					offline = true;
					buffer = await placeholder(n, width, height);
					placeholders++;
				}
				await writeFile(source(n), buffer);
				for (const size of THUMB_SIZES) {
					await sharp(buffer)
						.resize({ width: size, height: size, fit: 'inside', withoutEnlargement: true })
						.webp({ quality: 82 })
						.toFile(thumb(n, size));
				}
			} else downloaded++;
			onProgress(++done);
		}
	}
	await Promise.all(Array.from({ length: 6 }, worker));
	return { downloaded, placeholders };
}

/** Hardlink (spart Platz), sonst Kopie. */
async function place(from: string, to: string) {
	await mkdir(path.dirname(to), { recursive: true });
	try {
		await link(from, to);
	} catch (e) {
		if ((e as NodeJS.ErrnoException).code === 'EEXIST') return;
		await copyFile(from, to);
	}
}

/** Original und Vorschaubilder eines Beispielfotos anlegen. */
export async function placePhoto(photoId: number, originalPath: string, image: number) {
	await place(source(image), originalFile({ originalPath }));
	for (const size of THUMB_SIZES) await place(thumb(image, size), thumbFile(photoId, size));
}
