import { describe, expect, it } from 'vitest';
import { at, isoWeekday, isRevealed } from '../../schedule.ts';
import { PEOPLE } from './content.ts';
import { planDemo } from './plan.ts';

// Donnerstag, 26. November 2026 – einmal tagsüber, einmal während der Bewertung
const day = '2026-11-26';
const plan = (hour: number) =>
	planDemo({ today: day, now: at(day, hour), adminName: 'Test Admin', retentionDays: 14 });

describe('Beispieldaten', () => {
	const p = plan(14);

	it('sieht aus wie eine Plattform, die seit Monaten läuft', () => {
		expect(p.themes).toHaveLength(5);
		expect(p.photos.length).toBeGreaterThan(600);
		expect(p.votes.length).toBeGreaterThan(2000);
		expect(p.weeklyVotes.length).toBeGreaterThan(50);
		expect(p.feedback.length).toBe(150);
		expect(p.themes[0].startDate < '2026-08-01').toBe(true);
	});

	it('pro Person, Thema und Tag höchstens ein Foto – und nie am Montag (Wochenbewertung)', () => {
		const keys = p.photos.map((x) => `${x.person}:${x.theme}:${x.day}`);
		expect(new Set(keys).size).toBe(keys.length);
		expect(p.photos.some((x) => isoWeekday(x.day) === 1)).toBe(false);
		expect(p.photos.every((x) => p.themes[x.theme].members.includes(x.person))).toBe(true);
	});

	it('niemand bewertet das eigene Foto, Sterne 1–5, Wochenpunkte 3/2/1', () => {
		expect(p.votes.every((v) => p.photos[v.photo].person !== v.voter)).toBe(true);
		expect(p.votes.every((v) => v.stars >= 1 && v.stars <= 5)).toBe(true);
		expect(p.weeklyVotes.every((v) => p.photos[v.photo].person !== v.voter)).toBe(true);
		expect(new Set(p.weeklyVotes.map((v) => v.points))).toEqual(new Set([1, 2, 3]));
	});

	it('tagsüber: heutige Fotos ohne Sterne und nur von einem Teil', () => {
		const todays = p.photos.filter((x) => x.day === day);
		expect(todays.length).toBeGreaterThan(0);
		expect(p.votes.some((v) => p.photos[v.photo].day === day)).toBe(false);
	});

	it('abends: die Bewertung läuft schon teilweise', () => {
		const evening = plan(21);
		const todays = new Set(evening.photos.filter((x) => x.day === day).map((x) => x.ref));
		expect(evening.votes.some((v) => todays.has(v.photo))).toBe(true);
	});

	it('Feedback nur zu enthüllten Fotos und nicht von sich selbst', () => {
		expect(p.feedback.every((f) => isRevealed(p.photos[f.photo].day, at(day, 14)))).toBe(true);
		expect(p.feedback.every((f) => p.photos[f.photo].person !== f.author)).toBe(true);
	});

	it('Chatnachrichten liegen innerhalb der Aufbewahrung und erwähnen dich', () => {
		const oldest = at(day, 14).getTime() - 14 * 86_400_000;
		const all = p.chats.flatMap((c) => c.messages);
		expect(all.every((m) => m.createdAt.getTime() > oldest)).toBe(true);
		expect(all.some((m) => m.mentions.includes('admin'))).toBe(true);
		expect(all.every((m) => m.author >= 0 && m.author < PEOPLE.length)).toBe(true);
	});

	it('immer gleich (fester Zufall)', () => {
		expect(plan(14).photos.map((x) => x.image)).toEqual(p.photos.map((x) => x.image));
	});
});
