/**
 * Was zeigt die Seite «Registrieren»? Reine Funktion für Server und Tests.
 *
 * - `weiterleiten`: angemeldet, ohne Einladung → zur Startseite.
 * - `angemeldet`: angemeldet, aber mit Einladungslink → Hinweis, dass die Einladung für eine
 *   neue Person ist (z.B. Familienhandy oder man testet den eigenen Link).
 * - `formular`: gültige Einladung oder offene Registrierung.
 * - `ungueltig`: Einladungslink abgelaufen, schon benutzt oder zurückgezogen.
 * - `geschlossen`: ohne Einladung, Registrierung nur mit Einladung.
 */
export type RegistrationView =
	'weiterleiten' | 'angemeldet' | 'formular' | 'ungueltig' | 'geschlossen';

export function registrationView({
	loggedIn,
	hasToken,
	inviteValid,
	open
}: {
	loggedIn: boolean;
	hasToken: boolean;
	inviteValid: boolean;
	/** Registrierung ohne Einladung erlaubt (siehe `registrationOpen`). */
	open: boolean;
}): RegistrationView {
	if (loggedIn) return hasToken ? 'angemeldet' : 'weiterleiten';
	if (inviteValid) return 'formular';
	if (hasToken) return 'ungueltig';
	return open ? 'formular' : 'geschlossen';
}

/** Ohne Einladung darf man sich registrieren, wenn es offen ist oder noch niemand dabei ist. */
export function registrationOpen(setting: string, userCount: number): boolean {
	return setting === 'open' || userCount === 0;
}
