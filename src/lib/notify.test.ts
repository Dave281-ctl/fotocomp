import { describe, expect, it } from 'vitest';
import { defaultPrefs, isQuiet, quietLabel, resolvePrefs, resolveQuiet } from './notify.ts';

describe('Mitteilungs-Einstellungen', () => {
	it('Standard: Push für alles, Mail wie bisher, neues Feedback nur per Push', () => {
		const p = defaultPrefs(true);
		expect(p.voting).toEqual({ push: true, mail: true });
		expect(p.feedbackNew).toEqual({ push: true, mail: false });
		expect(defaultPrefs(false).voting).toEqual({ push: true, mail: false });
	});
	it('gespeicherte Werte gehen vor, fehlende Arten bekommen den Standard', () => {
		const p = resolvePrefs({ voting: { push: false, mail: true } }, true);
		expect(p.voting).toEqual({ push: false, mail: true });
		expect(p.result).toEqual({ push: true, mail: true });
	});
});

describe('Nicht stören', () => {
	it('Standard: 22 bis 7 Uhr, Dringendes trotzdem', () => {
		const q = resolveQuiet(null);
		expect(q).toEqual({ on: true, from: 22, until: 7, urgent: true });
		expect([21, 22, 3, 6, 7].map((h) => isQuiet(q, h))).toEqual([false, true, true, true, false]);
		expect(quietLabel(q)).toBe('22–7 Uhr');
	});
	it('eigene Zeit, auch tagsüber ohne Mitternacht', () => {
		const q = resolveQuiet({ from: 13, until: 15 });
		expect([12, 13, 14, 15].map((h) => isQuiet(q, h))).toEqual([false, true, true, false]);
	});
	it('aus oder gleiche Zeiten: nie still', () => {
		expect(isQuiet(resolveQuiet({ on: false }), 3)).toBe(false);
		expect(isQuiet(resolveQuiet({ from: 8, until: 8 }), 8)).toBe(false);
		expect(quietLabel(resolveQuiet({ on: false }))).toBe('aus');
	});
	it('ungültige gespeicherte Werte bekommen den Standard', () => {
		expect(resolveQuiet({ from: 25, until: -1, urgent: 'ja' as unknown as boolean })).toEqual({
			on: true,
			from: 22,
			until: 7,
			urgent: true
		});
	});
});
