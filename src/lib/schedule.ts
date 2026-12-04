/**
 * Zeitlogik des Wettbewerbs. Alles wird aus der Uhrzeit berechnet (Europe/Zurich),
 * nichts davon wird in der Datenbank gespeichert.
 *
 * Ein Wettbewerbstag D dauert von 05:00 (D) bis 05:00 (D+1):
 *   05:00–20:00  Upload
 *   20:00–05:00  Bewertung
 *   05:00 (D+1)  Enthüllung, danach beginnt Tag D+1
 * Am Wochenbewertungstag gibt es keinen Upload; der ganze Tag ist Wochenbewertung
 * über die sechs Tage davor.
 *
 * Hat bis 20:00 niemand ein Foto hochgeladen, gibt es nichts zu bewerten. Dann
 * öffnet der Upload für den Folgetag schon um 20:00 («früher Upload»).
 *
 * Wöchentliche und monatliche Themen haben eine Runde pro Woche (Mo–So) bzw. Monat
 * mit einem Foto pro Person. Das Foto zählt zum letzten Tag der Runde («Rundentag»):
 * Upload bis 20:00 an diesem Tag, danach Bewertung und Enthüllung wie sonst.
 * Monatsthemen: Bewertung noch drei ganze Tage lang, während die neue Runde schon
 * läuft; Enthüllung am vierten Tag um 05:00 (bis dahin bleiben die Fotos anonym).
 */
import { TZDate } from '@date-fns/tz';

export const TIME_ZONE = 'Europe/Zurich';
export const DAY_START_HOUR = 5;
export const VOTING_START_HOUR = 20;

export const WEEKDAYS = [
	'Montag',
	'Dienstag',
	'Mittwoch',
	'Donnerstag',
	'Freitag',
	'Samstag',
	'Sonntag'
];

/** Ein Datum als «YYYY-MM-DD». */
export type Day = string;

/** Wie oft sich die Runde eines Themas wiederholt. */
export const RHYTHMS = ['daily', 'weekly', 'monthly'] as const;
export type Rhythm = (typeof RHYTHMS)[number];

/** So viele Tage vor dem Rundentag kommt die Upload-Erinnerung (täglich: jeden Morgen). */
export const REMINDER_DAYS_BEFORE = { weekly: 1, monthly: 3 } as const;

/** So viele Tage nach dem Rundentag wird um 05:00 enthüllt (bis dahin läuft die Bewertung). */
export const revealDelay = (rhythm: Rhythm | undefined) => (rhythm === 'monthly' ? 4 : 1);

export interface ThemeSchedule {
	/** Fehlt = täglich. */
	rhythm?: Rhythm;
	startDate: Day;
	endDate: Day | null;
	endedAt: Date | null;
	weeklyVoteDay: number | null;
}

export type Phase =
	| { kind: 'upcoming'; startsAt: Date }
	| { kind: 'ended' }
	| { kind: 'upload'; day: Day; endsAt: Date; early?: boolean }
	| { kind: 'voting'; day: Day; endsAt: Date }
	| { kind: 'weekly'; day: Day; weekFrom: Day; weekTo: Day; endsAt: Date };

const pad = (n: number) => String(n).padStart(2, '0');

/** Datum und Uhrzeit eines Zeitpunkts in Zürcher Zeit. */
export function zurichParts(now: Date) {
	const z = new TZDate(now.getTime(), TIME_ZONE);
	return {
		date: `${z.getFullYear()}-${pad(z.getMonth() + 1)}-${pad(z.getDate())}`,
		hour: z.getHours(),
		minute: z.getMinutes()
	};
}

/** Zeitpunkt für ein Datum und eine Uhrzeit in Zürcher Zeit. */
export function at(day: Day, hour: number, minute = 0): Date {
	const [y, m, d] = day.split('-').map(Number);
	return new Date(new TZDate(y, m - 1, d, hour, minute, TIME_ZONE).getTime());
}

export function addDays(day: Day, days: number): Day {
	const [y, m, d] = day.split('-').map(Number);
	const date = new Date(Date.UTC(y, m - 1, d + days));
	return date.toISOString().slice(0, 10);
}

/** ISO-Wochentag: 1 = Montag … 7 = Sonntag. */
export function isoWeekday(day: Day): number {
	const [y, m, d] = day.split('-').map(Number);
	return new Date(Date.UTC(y, m - 1, d)).getUTCDay() || 7;
}

/** Der laufende Wettbewerbstag: vor 05:00 zählt noch der Vortag. */
export function gameDay(now: Date): Day {
	const { date, hour } = zurichParts(now);
	return hour < DAY_START_HOUR ? addDays(date, -1) : date;
}

/** Erster Tag der Woche bzw. des Monats, in dem `day` liegt. */
function periodStart(rhythm: Rhythm, day: Day): Day {
	if (rhythm === 'monthly') return `${day.slice(0, 8)}01`;
	if (rhythm === 'weekly') return addDays(day, 1 - isoWeekday(day));
	return day;
}

/** Der Rundentag zu `day`: letzter Tag der Woche/des Monats, spätestens das Ende des Themas. */
export function roundDay(theme: Pick<ThemeSchedule, 'rhythm' | 'endDate'>, day: Day): Day {
	const rhythm = theme.rhythm ?? 'daily';
	let last = day;
	if (rhythm === 'weekly') last = addDays(periodStart(rhythm, day), 6);
	if (rhythm === 'monthly') {
		// 31 Tage nach dem Ersten liegt sicher im nächsten Monat
		last = addDays(periodStart(rhythm, addDays(periodStart(rhythm, day), 31)), -1);
	}
	return theme.endDate && theme.endDate < last ? theme.endDate : last;
}

/** Kommt heute die Upload-Erinnerung eines wöchentlichen oder monatlichen Themas? */
export function isReminderDay(theme: ThemeSchedule, today: Day): boolean {
	if (!theme.rhythm || theme.rhythm === 'daily') return false;
	const first = [periodStart(theme.rhythm, today), theme.startDate].sort()[1];
	const reminder = addDays(roundDay(theme, today), -REMINDER_DAYS_BEFORE[theme.rhythm]);
	// Kurze Runde (Start oder Ende mittendrin): dann gleich am ersten Tag
	return today === (reminder < first ? first : reminder);
}

export function isWeeklyVoteDay(theme: ThemeSchedule, day: Day): boolean {
	if (theme.rhythm && theme.rhythm !== 'daily') return false;
	return theme.weeklyVoteDay != null && isoWeekday(day) === theme.weeklyVoteDay;
}

/**
 * In welcher Phase befindet sich ein Thema zum Zeitpunkt `now`?
 * `dayEmpty`: Für den laufenden Tag wurde kein Foto hochgeladen (siehe oben).
 */
export function themePhase(theme: ThemeSchedule, now: Date, dayEmpty = false): Phase {
	const day = gameDay(now);
	if (theme.endedAt && theme.endedAt <= now) return { kind: 'ended' };
	if (day < theme.startDate)
		return { kind: 'upcoming', startsAt: at(theme.startDate, DAY_START_HOUR) };
	if (theme.endDate && day > theme.endDate) {
		// Die letzte Runde eines Monatsthemas wird nach dem Ende noch fertig bewertet
		const endsAt = revealAt(theme.endDate, theme.rhythm);
		return now < endsAt ? { kind: 'voting', day: theme.endDate, endsAt } : { kind: 'ended' };
	}

	const nextDayStart = at(addDays(day, 1), DAY_START_HOUR);
	if (isWeeklyVoteDay(theme, day)) {
		return {
			kind: 'weekly',
			day,
			weekFrom: addDays(day, -6),
			weekTo: addDays(day, -1),
			endsAt: nextDayStart
		};
	}
	const { hour } = zurichParts(now);
	if (theme.rhythm && theme.rhythm !== 'daily') {
		const last = roundDay(theme, day);
		const votingStart = at(last, VOTING_START_HOUR);
		return now < votingStart
			? { kind: 'upload', day: last, endsAt: votingStart }
			: { kind: 'voting', day: last, endsAt: revealAt(last, theme.rhythm) };
	}
	if (hour >= DAY_START_HOUR && hour < VOTING_START_HOUR) {
		return { kind: 'upload', day, endsAt: at(day, VOTING_START_HOUR) };
	}
	const next = addDays(day, 1);
	if (dayEmpty && !isWeeklyVoteDay(theme, next) && (!theme.endDate || next <= theme.endDate)) {
		return { kind: 'upload', day: next, endsAt: at(next, VOTING_START_HOUR), early: true };
	}
	return { kind: 'voting', day, endsAt: nextDayStart };
}

/**
 * Welche Runde kann gerade bewertet werden? Bei Monatsthemen läuft die Bewertung
 * der alten Runde noch, während schon für die neue hochgeladen wird.
 */
export function openVoting(theme: ThemeSchedule, now: Date): { day: Day; endsAt: Date } | null {
	const phase = themePhase(theme, now);
	if (phase.kind === 'voting') return { day: phase.day, endsAt: phase.endsAt };
	if (theme.rhythm !== 'monthly' || phase.kind !== 'upload') return null;
	const day = addDays(periodStart('monthly', gameDay(now)), -1);
	const endsAt = revealAt(day, theme.rhythm);
	return day >= theme.startDate && now < endsAt ? { day, endsAt } : null;
}

/** Ist das Thema noch nicht beendet (läuft oder beginnt bald)? */
export function isThemeOpen(theme: ThemeSchedule, now: Date): boolean {
	return themePhase(theme, now).kind !== 'ended';
}

/**
 * Wann werden die Resultate einer Runde enthüllt? Um 05:00 am Folgetag, bei
 * Monatsthemen erst nach den drei Bewertungstagen. Gilt auch für die Wochenbewertung.
 */
export function revealAt(day: Day, rhythm?: Rhythm): Date {
	return at(addDays(day, revealDelay(rhythm)), DAY_START_HOUR);
}

export function isRevealed(day: Day, now: Date, rhythm?: Rhythm): boolean {
	return now >= revealAt(day, rhythm);
}

/** Die letzte enthüllte Runde vor dem laufenden Tag (Wochenbewertungstage übersprungen). */
export function lastRevealedDay(theme: ThemeSchedule, now: Date): Day | null {
	let day = addDays(gameDay(now), -1);
	if (theme.endDate && day > theme.endDate) day = theme.endDate;
	if (theme.rhythm && theme.rhythm !== 'daily') {
		// Läuft die Runde von `day` noch, gilt die davor
		if (roundDay(theme, day) !== day) day = addDays(periodStart(theme.rhythm, day), -1);
		// Wird diese Runde noch bewertet, gilt ebenfalls die davor
		if (!isRevealed(day, now, theme.rhythm)) day = addDays(periodStart(theme.rhythm, day), -1);
		return day >= theme.startDate ? day : null;
	}
	for (let i = 0; i < 7 && day >= theme.startDate; i++, day = addDays(day, -1)) {
		if (!isWeeklyVoteDay(theme, day)) return day;
	}
	return null;
}

// ------------------------------------------------------------- Formatierung

const formatter = (options: Intl.DateTimeFormatOptions) =>
	new Intl.DateTimeFormat('de-CH', { timeZone: TIME_ZONE, ...options });

const dayFormat = formatter({ weekday: 'long', day: 'numeric', month: 'long' });
const shortDayFormat = formatter({ weekday: 'short', day: 'numeric', month: 'short' });
const timeFormat = formatter({ hour: '2-digit', minute: '2-digit' });

/** «Mittwoch, 18. November» */
export function formatDay(day: Day): string {
	return dayFormat.format(at(day, 12));
}

/** «Mi., 18. Nov.» */
export function formatShortDay(day: Day): string {
	return shortDayFormat.format(at(day, 12));
}

const monthFormat = formatter({ month: 'long', year: 'numeric' });

/** Bezeichnung einer Runde: «Mittwoch, 18. November», «Woche bis So., 22. Nov.», «November 2026». */
export function formatRound(rhythm: Rhythm | undefined, day: Day): string {
	if (rhythm === 'monthly') return monthFormat.format(at(day, 12));
	if (rhythm === 'weekly') return `Woche bis ${formatShortDay(day)}`;
	return formatDay(day);
}

/** Wie der Sieg einer Runde heisst. */
export function winLabel(rhythm: Rhythm | undefined): string {
	if (rhythm === 'monthly') return 'Bild des Monats';
	return rhythm === 'weekly' ? 'Bild der Woche' : 'Tagessieg';
}

/** «Foto des Tages», «Foto der Woche», «Foto des Monats» */
export function photoLabel(rhythm: Rhythm | undefined): string {
	if (rhythm === 'monthly') return 'Foto des Monats';
	return rhythm === 'weekly' ? 'Foto der Woche' : 'Foto des Tages';
}

/** «Jeden Tag ein Foto», «Jede Woche ein Foto», «Jeden Monat ein Foto» */
export function rhythmLabel(rhythm: Rhythm | undefined): string {
	if (rhythm === 'monthly') return 'Jeden Monat ein Foto';
	return rhythm === 'weekly' ? 'Jede Woche ein Foto' : 'Jeden Tag ein Foto';
}

export function formatTime(date: Date): string {
	return timeFormat.format(date);
}

const weekdayTimeFormat = formatter({ weekday: 'long', hour: '2-digit', minute: '2-digit' });

/** «Dienstag, 19:00» */
export function formatWeekdayTime(date: Date): string {
	return weekdayTimeFormat.format(date);
}

const shortWeekdayFormat = formatter({ weekday: 'short' });

/** Frist kurz und menschlich: «bis 20:00 Uhr», «bis morgen 05:00 Uhr», «bis Di. 09:00 Uhr». */
export function formatDeadline(deadline: Date, now: Date): string {
	const time = formatTime(deadline);
	const day = zurichParts(deadline).date;
	const today = zurichParts(now).date;
	if (day === today) return `bis ${time} Uhr`;
	if (day === addDays(today, 1)) return `bis morgen ${time} Uhr`;
	if (day > addDays(today, 6)) return `bis ${formatShortDay(day)}, ${time} Uhr`;
	return `bis ${shortWeekdayFormat.format(deadline)} ${time} Uhr`;
}

/** Wann etwas passiert ist: «heute 05:00», «gestern 19:12», «Mo. 05:00». */
export function formatWhen(date: Date, now: Date): string {
	const time = formatTime(date);
	const day = zurichParts(date).date;
	const today = zurichParts(now).date;
	if (day === today) return `heute ${time}`;
	if (day === addDays(today, -1)) return `gestern ${time}`;
	return `${shortWeekdayFormat.format(date)} ${time}`;
}

interface ThemeSummaryInput {
	rhythm?: Rhythm;
	startDate: Day;
	endDate: Day | null;
	weeklyVoteDay: number | null;
	feedbackDay: number | null;
	feedbackTime: string | null;
	feedbackHours: number;
}

/** Kurzbeschreibung des Ablaufs, z.B. für die Themenliste. */
export function themeSummary(t: ThemeSummaryInput): string[] {
	const lines = [
		t.endDate
			? `${formatShortDay(t.startDate)} – ${formatShortDay(t.endDate)}`
			: `Ab ${formatShortDay(t.startDate)}, wiederkehrend`
	];
	lines.push(rhythmLabel(t.rhythm));
	if (t.weeklyVoteDay) lines.push(`Wochenbewertung am ${WEEKDAYS[t.weeklyVoteDay - 1]}`);
	if (t.feedbackDay && t.feedbackTime) {
		lines.push(
			`Feedback-Runde ${WEEKDAYS[t.feedbackDay - 1]} ${t.feedbackTime} (${t.feedbackHours} h)`
		);
	}
	return lines;
}

/** Fotos eines Tages sind für andere ab 20:00 sichtbar (Beginn der Bewertung). */
export function isPhotoPublic(day: Day, now: Date): boolean {
	return now >= at(day, VOTING_START_HOUR);
}

/** Der letzte Wochenbewertungstag vor dem laufenden Tag (innerhalb einer Woche), falls vorhanden. */
export function lastWeeklyVoteDay(theme: ThemeSchedule, now: Date): Day | null {
	if (!theme.weeklyVoteDay) return null;
	for (let i = 1; i <= 7; i++) {
		const day = addDays(gameDay(now), -i);
		if (day < theme.startDate) return null;
		if (isWeeklyVoteDay(theme, day)) return isRevealed(day, now) ? day : null;
	}
	return null;
}

/**
 * Die Tage, die eine Feedback-Runde behandelt: die letzten sieben Tage, deren
 * Fotos beim Start der Runde schon sichtbar sind (ab 20:00 des jeweiligen Tages).
 */
export function feedbackRoundDays(startsAt: Date): { from: Day; to: Day } {
	const { date, hour } = zurichParts(startsAt);
	const to = hour >= VOTING_START_HOUR ? date : addDays(date, -1);
	return { from: addDays(to, -6), to };
}

interface FeedbackSchedule {
	feedbackDay: number | null;
	feedbackTime: string | null;
	feedbackHours: number;
}

/**
 * Die laufende oder nächste automatische Feedback-Runde eines Themas
 * (z.B. jeden Montag 19:00 für 24 Stunden).
 */
export function autoFeedbackRound(
	theme: FeedbackSchedule,
	now: Date
): { startsAt: Date; endsAt: Date } | null {
	if (!theme.feedbackDay || !theme.feedbackTime) return null;
	const [h, m] = theme.feedbackTime.split(':').map(Number);
	const today = zurichParts(now).date;
	for (let i = -7; i <= 7; i++) {
		const day = addDays(today, i);
		if (isoWeekday(day) !== theme.feedbackDay) continue;
		const startsAt = at(day, h, m);
		const endsAt = new Date(startsAt.getTime() + theme.feedbackHours * 3_600_000);
		if (endsAt > now) return { startsAt, endsAt };
	}
	return null;
}
