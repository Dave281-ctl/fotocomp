import { describe, expect, it } from 'vitest';
import { formatAperture, formatExposure } from './exif-format.ts';

describe('Aufnahmedaten', () => {
	it('rundet ungenaue Blendenwerte der Kamera', () => {
		expect(formatAperture(1.7799999713897705)).toBe('ƒ/1.8');
		expect(formatAperture(8)).toBe('ƒ/8');
		expect(formatAperture(2.8)).toBe('ƒ/2.8');
	});

	it('zeigt Belichtungszeiten als Bruch oder auf eine Stelle gerundet', () => {
		expect(formatExposure(0.004)).toBe('1/250 s');
		expect(formatExposure(1.3333333)).toBe('1.3 s');
		expect(formatExposure(2)).toBe('2 s');
	});
});
