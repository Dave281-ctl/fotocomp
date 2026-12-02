import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
	avatarFile,
	avatarOriginal,
	avatarVersions,
	cropAvatar,
	deleteAvatars,
	fitCrop,
	saveAvatar
} from './avatars.ts';
import { closeExifTool } from './convert.ts';

const dir = mkdtempSync(path.join(tmpdir(), 'fotocomp-avatar-'));
const before = process.env.DATA_DIR;
const fixture = (name: string) =>
	new File([readFileSync(new URL(`./fixtures/${name}`, import.meta.url))], name);

beforeAll(() => {
	process.env.DATA_DIR = dir;
});
afterAll(async () => {
	if (before === undefined) delete process.env.DATA_DIR;
	else process.env.DATA_DIR = before;
	rmSync(dir, { recursive: true, force: true });
	await closeExifTool();
});

describe('Profilbilder', () => {
	it('speichert, ersetzt und löscht', async () => {
		expect(await avatarVersions()).toEqual({});
		for (const name of ['plain.png', 'portrait.jpg', 'portrait.heic']) {
			await saveAvatar(7, fixture(name));
			const files = readdirSync(path.join(dir, 'photos', 'avatars'));
			expect(files.filter((f) => f.endsWith('.webp'))).toHaveLength(1);
			const { 7: version } = await avatarVersions();
			const meta = await sharp(readFileSync(avatarFile('7', String(version))!)).metadata();
			expect([meta.format, meta.width, meta.height]).toEqual(['webp', 320, 320]);
			expect(meta.exif).toBeUndefined();
		}
		await saveAvatar(77, fixture('plain.png'));
		await deleteAvatars([7]);
		expect(Object.keys(await avatarVersions())).toEqual(['77']);
		expect(await avatarOriginal(7)).toBeNull();
		expect(await avatarOriginal(77)).not.toBeNull();
	});

	it('beginnt mittig und lässt den Ausschnitt neu wählen', async () => {
		// Querformat 400×200, links rot, rechts blau
		const png = await sharp({
			create: { width: 400, height: 200, channels: 3, background: '#f00' }
		})
			.composite([
				{
					input: { create: { width: 200, height: 200, channels: 3, background: '#00f' } },
					left: 200,
					top: 0
				}
			])
			.png()
			.toBuffer();
		await saveAvatar(9, new File([new Uint8Array(png)], 'quer.png'));
		expect(await avatarOriginal(9)).toEqual({
			left: 100,
			top: 0,
			size: 200,
			width: 400,
			height: 200
		});
		const first = (await avatarVersions())[9];

		await cropAvatar(9, { left: 0, top: 0, size: 200 });
		const version = (await avatarVersions())[9];
		expect(version).toBeGreaterThan(first);
		const avatar = sharp(readFileSync(avatarFile('9', String(version))!));
		const { dominant } = await avatar.stats();
		expect(dominant.r).toBeGreaterThan(200);
		expect(dominant.b).toBeLessThan(50);
		expect((await avatar.metadata()).width).toBe(320);
		expect((await avatarOriginal(9))?.left).toBe(0);
		expect(
			readdirSync(path.join(dir, 'photos', 'avatars')).filter((f) => f.startsWith('9_'))
		).toHaveLength(1);
	});

	it('hält den Ausschnitt im Bild', () => {
		expect(fitCrop({ left: -50, top: 30, size: 999 }, 400, 200)).toEqual({
			left: 0,
			top: 0,
			size: 200
		});
		expect(fitCrop({ left: 390, top: 190, size: 10 }, 400, 200)).toEqual({
			left: 336,
			top: 136,
			size: 64
		});
		expect(fitCrop({ left: NaN, top: 0, size: NaN }, 400, 200)).toEqual({
			left: 100,
			top: 0,
			size: 200
		});
	});

	it('ohne Original lässt sich nichts zuschneiden', async () => {
		await expect(cropAvatar(99, { left: 0, top: 0, size: 100 })).rejects.toThrow('Original');
	});

	it('lehnt andere Dateien ab und lässt das bisherige Bild stehen', async () => {
		await saveAvatar(8, fixture('plain.png'));
		const { 8: version } = await avatarVersions();
		await expect(saveAvatar(8, fixture('text.txt'))).rejects.toThrow();
		expect((await avatarVersions())[8]).toBe(version);
	});

	it('führt nie aus dem Ordner hinaus', () => {
		expect(avatarFile('../7', '1')).toBeNull();
		expect(avatarFile('7', '1/../../x')).toBeNull();
	});
});
