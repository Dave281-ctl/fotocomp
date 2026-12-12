import { describe, expect, it } from 'vitest';
import { RELEASE_NEWS, releaseKey, releaseNews } from './neuigkeiten.ts';

const news = { '0.11.0': ['Neu A', 'Neu B'] };

describe('releaseKey', () => {
	it('nimmt nur die Versionsnummer', () => {
		expect(releaseKey('v0.11.0')).toBe('0.11.0');
		expect(releaseKey('0.11.0-beta.6')).toBe('0.11.0');
		expect(releaseKey('dev')).toBeNull();
	});
});

describe('releaseNews', () => {
	it('zeigt die Punkte, solange sie noch nicht gesehen wurden', () => {
		expect(releaseNews('0.11.0', null, news)).toEqual({
			version: '0.11.0',
			title: '0.11',
			points: ['Neu A', 'Neu B']
		});
		expect(releaseNews('0.11.0', '0.10.0', news)?.version).toBe('0.11.0');
	});

	it('Beta zeigt den Eintrag der geplanten Version', () => {
		expect(releaseNews('0.11.0-beta.6', null, news)?.version).toBe('0.11.0');
	});

	it('nichts, wenn schon gesehen oder eine neuere Version gesehen', () => {
		expect(releaseNews('0.11.0', '0.11.0', news)).toBeNull();
		expect(releaseNews('0.11.0', '0.12.0', news)).toBeNull();
	});

	it('nichts ohne Eintrag (z.B. Fehlerbehebung) und lokal', () => {
		expect(releaseNews('0.11.1', null, news)).toBeNull();
		expect(releaseNews('dev', null, news)).toBeNull();
	});

	it('höchstens drei kurze Punkte pro Version', () => {
		for (const points of Object.values(RELEASE_NEWS)) {
			expect(points.length).toBeGreaterThan(0);
			expect(points.length).toBeLessThanOrEqual(3);
			for (const p of points) expect(p.length).toBeLessThanOrEqual(90);
		}
	});
});
