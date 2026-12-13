import { describe, expect, it } from 'vitest';
import { registrationOpen, registrationView } from './registration-rules.ts';

const gast = { loggedIn: false, hasToken: false, inviteValid: false, open: false };

describe('Seite «Registrieren»', () => {
	it('zeigt mit gültiger Einladung immer das Formular, auch wenn nur mit Einladung', () => {
		expect(registrationView({ ...gast, hasToken: true, inviteValid: true })).toBe('formular');
	});

	it('erklärt abgelaufene oder benutzte Einladungen, statt «Nur mit Einladung» zu zeigen', () => {
		expect(registrationView({ ...gast, hasToken: true })).toBe('ungueltig');
		expect(registrationView({ ...gast, hasToken: true, open: true })).toBe('ungueltig');
	});

	it('leitet Angemeldete mit Einladungslink nicht still weiter', () => {
		expect(registrationView({ ...gast, loggedIn: true, hasToken: true, inviteValid: true })).toBe(
			'angemeldet'
		);
		expect(registrationView({ ...gast, loggedIn: true })).toBe('weiterleiten');
	});

	it('richtet sich ohne Einladung nach der Einstellung', () => {
		expect(registrationView({ ...gast, open: true })).toBe('formular');
		expect(registrationView(gast)).toBe('geschlossen');
	});
});

describe('Registrierung ohne Einladung', () => {
	it('ist offen, wenn eingestellt oder noch niemand dabei ist', () => {
		expect(registrationOpen('open', 5)).toBe(true);
		expect(registrationOpen('invite', 0)).toBe(true);
		expect(registrationOpen('invite', 5)).toBe(false);
	});
});
