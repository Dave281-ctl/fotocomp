import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { avatarFile, avatarVersions, deleteAvatars, saveAvatar } from './avatars.ts';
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
			expect(files).toHaveLength(1);
			const { 7: version } = await avatarVersions();
			const meta = await sharp(readFileSync(avatarFile('7', String(version))!)).metadata();
			expect([meta.format, meta.width, meta.height]).toEqual(['webp', 320, 320]);
			expect(meta.exif).toBeUndefined();
		}
		await saveAvatar(77, fixture('plain.png'));
		await deleteAvatars([7]);
		expect(Object.keys(await avatarVersions())).toEqual(['77']);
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
