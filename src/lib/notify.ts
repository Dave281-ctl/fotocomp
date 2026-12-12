/** Mitteilungsarten und Einstellungen pro Benutzer – gemeinsam für Server und Browser. */

export const NOTIFY_KINDS = [
	{ key: 'upload', label: 'Hochladen-Erinnerung', hint: 'morgens, wenn noch ein Foto fehlt' },
	{ key: 'voting', label: 'Bewertung offen', hint: 'um 20 Uhr' },
	{ key: 'result', label: 'Resultat & Wochenfoto', hint: 'am Morgen' },
	{ key: 'weekly', label: 'Wochenfoto wählen', hint: 'am Wochenbewertungstag' },
	{ key: 'feedbackRound', label: 'Feedback-Runde', hint: 'beim Start einer Runde' },
	{ key: 'feedbackNew', label: 'Neues Feedback zu deinem Foto', hint: 'mit Namen' }
] as const;

export type NotifyKind = (typeof NOTIFY_KINDS)[number]['key'];
export type Channel = 'push' | 'mail';
export type NotifyPrefs = Record<NotifyKind, Record<Channel, boolean>>;

/**
 * Standard: Push für alles (sobald ein Gerät Push erlaubt hat). Mail wie die
 * frühere Einstellung «Erinnerungen per Mail»; neues Feedback nur per Push.
 */
export function defaultPrefs(emailOn: boolean): NotifyPrefs {
	const prefs = {} as NotifyPrefs;
	for (const { key } of NOTIFY_KINDS) {
		prefs[key] = { push: true, mail: emailOn && key !== 'feedbackNew' };
	}
	return prefs;
}

/** Gespeicherte Einstellungen über die Standardwerte legen (neue Arten bekommen den Standard). */
export function resolvePrefs(stored: Partial<NotifyPrefs> | null, emailOn: boolean): NotifyPrefs {
	const prefs = defaultPrefs(emailOn);
	for (const { key } of NOTIFY_KINDS) {
		const s = stored?.[key];
		if (s) prefs[key] = { push: s.push ?? prefs[key].push, mail: s.mail ?? prefs[key].mail };
	}
	return prefs;
}

/**
 * «Nicht stören»: Jede Person wählt ihre Ruhezeit (volle Stunden, Zürcher Zeit).
 * Was in dieser Zeit anfällt, kommt am Ende gesammelt (Push und Mail).
 * `urgent`: Direktnachrichten, Erwähnungen und Antworten trotzdem sofort.
 */
export interface QuietPrefs {
	on: boolean;
	from: number;
	until: number;
	urgent: boolean;
}

export const DEFAULT_QUIET: QuietPrefs = { on: true, from: 22, until: 7, urgent: true };

const hourOr = (value: unknown, fallback: number) =>
	Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 23
		? (value as number)
		: fallback;

/** Gespeicherte Werte über den Standard legen, Ungültiges verwerfen. */
export function resolveQuiet(stored?: Partial<QuietPrefs> | null): QuietPrefs {
	return {
		on: typeof stored?.on === 'boolean' ? stored.on : DEFAULT_QUIET.on,
		from: hourOr(stored?.from, DEFAULT_QUIET.from),
		until: hourOr(stored?.until, DEFAULT_QUIET.until),
		urgent: typeof stored?.urgent === 'boolean' ? stored.urgent : DEFAULT_QUIET.urgent
	};
}

/** Liegt diese Stunde in der Ruhezeit? Auch über Mitternacht (z.B. 22 bis 7). */
export function isQuiet(quiet: QuietPrefs, hour: number): boolean {
	if (!quiet.on || quiet.from === quiet.until) return false;
	return quiet.from < quiet.until
		? hour >= quiet.from && hour < quiet.until
		: hour >= quiet.from || hour < quiet.until;
}

/** «22–7 Uhr» bzw. «aus» – für Texte und das Push-Protokoll */
export function quietLabel(quiet: QuietPrefs): string {
	if (!quiet.on || quiet.from === quiet.until) return 'aus';
	return `${quiet.from}–${quiet.until} Uhr`;
}
