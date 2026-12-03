import { describe, expect, it } from 'vitest';
import {
	addDays,
	autoFeedbackRound,
	feedbackRoundDays,
	formatDeadline,
	formatWhen,
	at,
	gameDay,
	isReminderDay,
	isRevealed,
	isoWeekday,
	lastRevealedDay,
	lastWeeklyVoteDay,
	openVoting,
	roundDay,
	themePhase,
	type ThemeSchedule
} from './schedule.ts';

/** Zürcher Ortszeit als Zeitpunkt, z.B. z('2026-11-18', 19, 59). */
const z = (day: string, h: number, m = 0) => at(day, h, m);

const theme: ThemeSchedule = {
	startDate: '2026-11-16', // Montag
	endDate: null,
	endedAt: null,
	weeklyVoteDay: 7 // Sonntag
};

describe('Hilfsfunktionen', () => {
	it('rechnet Zürcher Zeit korrekt um (Winter- und Sommerzeit)', () => {
		expect(at('2026-01-15', 12).toISOString()).toBe('2026-01-15T11:00:00.000Z');
		expect(at('2026-07-15', 12).toISOString()).toBe('2026-07-15T10:00:00.000Z');
	});

	it('addiert Tage über Monats- und Jahresgrenzen', () => {
		expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
		expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
	});

	it('kennt die ISO-Wochentage', () => {
		expect(isoWeekday('2026-11-16')).toBe(1);
		expect(isoWeekday('2026-11-22')).toBe(7);
	});

	it('zählt vor 05:00 noch zum Vortag', () => {
		expect(gameDay(z('2026-11-18', 4, 59))).toBe('2026-11-17');
		expect(gameDay(z('2026-11-18', 5, 0))).toBe('2026-11-18');
	});
});

describe('themePhase', () => {
	it('Upload von 05:00 bis 19:59', () => {
		expect(themePhase(theme, z('2026-11-18', 5)).kind).toBe('upload');
		expect(themePhase(theme, z('2026-11-18', 19, 59))).toMatchObject({
			kind: 'upload',
			day: '2026-11-18'
		});
	});

	it('Bewertung von 20:00 bis 04:59 am Folgetag', () => {
		expect(themePhase(theme, z('2026-11-18', 20))).toMatchObject({
			kind: 'voting',
			day: '2026-11-18'
		});
		expect(themePhase(theme, z('2026-11-19', 4, 59))).toMatchObject({
			kind: 'voting',
			day: '2026-11-18'
		});
		expect(themePhase(theme, z('2026-11-19', 5))).toMatchObject({
			kind: 'upload',
			day: '2026-11-19'
		});
	});

	it('Wochenbewertung am ganzen Wochentag über die sechs Tage davor', () => {
		const phase = themePhase(theme, z('2026-11-22', 21));
		expect(phase).toMatchObject({
			kind: 'weekly',
			day: '2026-11-22',
			weekFrom: '2026-11-16',
			weekTo: '2026-11-21'
		});
		expect(themePhase(theme, z('2026-11-23', 4)).kind).toBe('weekly');
		expect(themePhase(theme, z('2026-11-23', 5)).kind).toBe('upload');
	});

	it('vor dem Start und nach dem Ende', () => {
		expect(themePhase(theme, z('2026-11-16', 4)).kind).toBe('upcoming');
		const fixed = { ...theme, endDate: '2026-11-20' };
		expect(themePhase(fixed, z('2026-11-21', 3)).kind).toBe('voting');
		expect(themePhase(fixed, z('2026-11-21', 5)).kind).toBe('ended');
	});

	it('von Hand beendete Themen', () => {
		const ended = { ...theme, endedAt: z('2026-11-18', 10) };
		expect(themePhase(ended, z('2026-11-18', 9)).kind).toBe('upload');
		expect(themePhase(ended, z('2026-11-18', 10)).kind).toBe('ended');
	});

	it('Zeitumstellung: Phasen bleiben an der Ortszeit', () => {
		// Umstellung auf Sommerzeit am 29.3.2026, auf Winterzeit am 25.10.2026
		const t = { ...theme, startDate: '2026-01-01', weeklyVoteDay: null };
		expect(themePhase(t, z('2026-03-29', 5)).kind).toBe('upload');
		expect(themePhase(t, z('2026-03-29', 20))).toMatchObject({ kind: 'voting' });
		expect(themePhase(t, z('2026-10-25', 4, 59)).kind).toBe('voting');
		expect(themePhase(t, z('2026-10-25', 5)).kind).toBe('upload');
	});
});

describe('Früher Upload, wenn heute niemand hochgeladen hat', () => {
	it('öffnet um 20:00 den Upload für morgen bis morgen 20:00', () => {
		expect(themePhase(theme, z('2026-11-18', 20), true)).toMatchObject({
			kind: 'upload',
			day: '2026-11-19',
			endsAt: z('2026-11-19', 20),
			early: true
		});
		expect(themePhase(theme, z('2026-11-19', 4, 59), true)).toMatchObject({
			kind: 'upload',
			day: '2026-11-19'
		});
	});

	it('gilt nur für leere Tage', () => {
		expect(themePhase(theme, z('2026-11-18', 20), false).kind).toBe('voting');
	});

	it('nicht vor dem Wochenbewertungstag', () => {
		// Sa 21.11.: morgen (So) ist Wochenbewertung, dort gibt es keinen Upload
		expect(themePhase(theme, z('2026-11-21', 21), true).kind).toBe('voting');
	});

	it('nicht am letzten Tag eines Themas mit Enddatum', () => {
		const fixed = { ...theme, endDate: '2026-11-20' };
		expect(themePhase(fixed, z('2026-11-20', 21), true).kind).toBe('voting');
		expect(themePhase(fixed, z('2026-11-19', 21), true).kind).toBe('upload');
	});
});

describe('Enthüllung', () => {
	it('Resultat eines Tages ab 05:00 am Folgetag', () => {
		expect(isRevealed('2026-11-18', z('2026-11-19', 4, 59))).toBe(false);
		expect(isRevealed('2026-11-18', z('2026-11-19', 5))).toBe(true);
	});

	it('letzte enthüllte Tagesrunde überspringt den Wochentag', () => {
		expect(lastRevealedDay(theme, z('2026-11-18', 12))).toBe('2026-11-17');
		expect(lastRevealedDay(theme, z('2026-11-23', 12))).toBe('2026-11-21');
		expect(lastRevealedDay(theme, z('2026-11-16', 12))).toBeNull();
	});
});

describe('lastWeeklyVoteDay', () => {
	it('findet den letzten enthüllten Wochentag', () => {
		expect(lastWeeklyVoteDay(theme, z('2026-11-22', 21))).toBeNull();
		expect(lastWeeklyVoteDay(theme, z('2026-11-23', 5))).toBe('2026-11-22');
		expect(lastWeeklyVoteDay(theme, z('2026-11-29', 4))).toBe('2026-11-22');
		expect(lastWeeklyVoteDay(theme, z('2026-11-30', 5))).toBe('2026-11-29');
	});
});

describe('autoFeedbackRound', () => {
	const fb = { feedbackDay: 1, feedbackTime: '19:00', feedbackHours: 24 };
	it('liefert die laufende Runde', () => {
		const r = autoFeedbackRound(fb, z('2026-11-24', 10))!; // Dienstag
		expect(r.startsAt).toEqual(z('2026-11-23', 19));
		expect(r.endsAt).toEqual(z('2026-11-24', 19));
	});
	it('liefert sonst die nächste Runde', () => {
		const r = autoFeedbackRound(fb, z('2026-11-24', 19))!;
		expect(r.startsAt).toEqual(z('2026-11-30', 19));
	});
	it('ohne Rhythmus keine Runde', () => {
		expect(autoFeedbackRound({ ...fb, feedbackDay: null }, z('2026-11-24', 10))).toBeNull();
	});
});

describe('feedbackRoundDays', () => {
	it('nimmt die sieben Tage vor dem Start, wenn die Runde tagsüber beginnt', () => {
		// Montag 09:00: Montagsfotos sind noch verborgen
		expect(feedbackRoundDays(z('2026-11-23', 9))).toEqual({ from: '2026-11-16', to: '2026-11-22' });
	});
	it('zählt den Starttag mit, wenn die Runde ab 20:00 beginnt', () => {
		expect(feedbackRoundDays(z('2026-11-23', 20))).toEqual({
			from: '2026-11-17',
			to: '2026-11-23'
		});
	});
	it('gilt auch über den Monatswechsel', () => {
		expect(feedbackRoundDays(z('2026-12-02', 19))).toEqual({
			from: '2026-11-25',
			to: '2026-12-01'
		});
	});
});

describe('Fristen und Zeitpunkte', () => {
	const now = z('2026-11-25', 10); // Mittwoch
	it('formatiert Fristen relativ zu heute', () => {
		expect(formatDeadline(z('2026-11-25', 20), now)).toBe('bis 20:00 Uhr');
		expect(formatDeadline(z('2026-11-26', 5), now)).toBe('bis morgen 05:00 Uhr');
		expect(formatDeadline(z('2026-11-30', 9), now)).toMatch(/^bis Mo\.? 09:00 Uhr$/);
	});
	it('formatiert vergangene Zeitpunkte', () => {
		expect(formatWhen(z('2026-11-25', 5), now)).toBe('heute 05:00');
		expect(formatWhen(z('2026-11-24', 19, 12), now)).toBe('gestern 19:12');
	});
});

describe('Wöchentliche und monatliche Themen', () => {
	const monthly: ThemeSchedule = { ...theme, rhythm: 'monthly', weeklyVoteDay: null };
	const weekly: ThemeSchedule = { ...theme, rhythm: 'weekly', weeklyVoteDay: null };

	it('kennt den letzten Tag der Runde', () => {
		expect(roundDay(weekly, '2026-11-18')).toBe('2026-11-22');
		expect(roundDay(weekly, '2026-11-22')).toBe('2026-11-22');
		expect(roundDay(monthly, '2026-11-18')).toBe('2026-11-30');
		expect(roundDay(monthly, '2026-12-31')).toBe('2026-12-31');
		expect(roundDay(monthly, '2028-02-01')).toBe('2028-02-29');
		expect(roundDay({ ...monthly, endDate: '2026-12-10' }, '2026-12-02')).toBe('2026-12-10');
	});

	it('Upload bis 20:00 am letzten Tag, dann Bewertung, dann neue Runde', () => {
		expect(themePhase(monthly, z('2026-11-18', 22))).toMatchObject({
			kind: 'upload',
			day: '2026-11-30',
			endsAt: z('2026-11-30', 20)
		});
		expect(themePhase(monthly, z('2026-11-30', 19, 59)).kind).toBe('upload');
		expect(themePhase(monthly, z('2026-11-30', 20))).toMatchObject({
			kind: 'voting',
			day: '2026-11-30'
		});
		expect(themePhase(monthly, z('2026-12-01', 4, 59)).kind).toBe('voting');
		expect(themePhase(monthly, z('2026-12-01', 5))).toMatchObject({
			kind: 'upload',
			day: '2026-12-31'
		});
		expect(themePhase(weekly, z('2026-11-22', 21)).kind).toBe('voting');
	});

	it('Monatsthemen: drei Tage Bewertung, während die neue Runde läuft', () => {
		const voting = { day: '2026-11-30', endsAt: z('2026-12-04', 5) };
		expect(openVoting(monthly, z('2026-11-30', 19, 59))).toBe(null);
		expect(openVoting(monthly, z('2026-11-30', 20))).toEqual(voting);
		expect(openVoting(monthly, z('2026-12-04', 4, 59))).toEqual(voting);
		expect(openVoting(monthly, z('2026-12-04', 5))).toBe(null);
		expect(isRevealed('2026-11-30', z('2026-12-04', 4, 59), 'monthly')).toBe(false);
		expect(isRevealed('2026-11-30', z('2026-12-04', 5), 'monthly')).toBe(true);
		// Erst im Dezember gestartet: keine Runde für November
		const late = { ...monthly, startDate: '2026-12-01' };
		expect(openVoting(late, z('2026-12-02', 12))).toBe(null);
		// Nach dem Ende wird die letzte Runde noch fertig bewertet
		const fixed = { ...monthly, endDate: '2026-12-10' };
		expect(openVoting(fixed, z('2026-12-13', 12))?.day).toBe('2026-12-10');
		expect(themePhase(fixed, z('2026-12-14', 5)).kind).toBe('ended');
		expect(openVoting(weekly, z('2026-11-23', 5))).toBe(null);
	});

	it('kennt die letzte enthüllte Runde', () => {
		expect(lastRevealedDay(monthly, z('2026-11-30', 22))).toBe(null);
		expect(lastRevealedDay(monthly, z('2026-12-04', 4, 59))).toBe(null);
		expect(lastRevealedDay(monthly, z('2026-12-04', 5))).toBe('2026-11-30');
		expect(lastRevealedDay(monthly, z('2027-01-02', 5))).toBe('2026-11-30');
		expect(lastRevealedDay(monthly, z('2026-12-20', 5))).toBe('2026-11-30');
		expect(lastRevealedDay(weekly, z('2026-12-02', 12))).toBe('2026-11-29');
		const fixed = { ...monthly, endDate: '2026-12-10' };
		expect(lastRevealedDay(fixed, z('2026-12-20', 12))).toBe('2026-12-10');
	});

	it('erinnert einmal pro Runde: monatlich 3 Tage, wöchentlich 1 Tag vorher', () => {
		const days = (th: ThemeSchedule, from: string, n: number) =>
			Array.from({ length: n }, (_, i) => addDays(from, i)).filter((d) => isReminderDay(th, d));
		expect(days(monthly, '2026-12-01', 59)).toEqual(['2026-12-28', '2027-01-28']);
		expect(days(weekly, '2026-11-30', 14)).toEqual(['2026-12-05', '2026-12-12']);
		expect(days(theme, '2026-11-16', 14)).toEqual([]);
		// Start kurz vor Monatsende: gleich am ersten Tag
		expect(days({ ...monthly, startDate: '2026-12-30' }, '2026-12-30', 2)).toEqual(['2026-12-30']);
	});

	it('kennt keine Wochenbewertung', () => {
		expect(themePhase({ ...monthly, weeklyVoteDay: 7 }, z('2026-11-22', 12)).kind).toBe('upload');
	});
});
