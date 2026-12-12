import { describe, expect, it } from 'vitest';
import { canInvite } from './invite-rules.ts';

const creator = { id: 1, role: 'user' };
const member = { id: 2, role: 'user' };
const admin = { id: 3, role: 'admin' };
const privat = { restricted: true, membersCanInvite: false, createdBy: 1 };
const offen = { isMember: true, isOpen: true };

describe('Einladen zu Themen «nur für Einzelne»', () => {
	it('erlaubt es dem Ersteller und Admins', () => {
		expect(canInvite(creator, privat, offen)).toBe(true);
		expect(canInvite(admin, privat, { isMember: false, isOpen: true })).toBe(true);
	});

	it('erlaubt es Mitmachenden nur mit Erlaubnis des Erstellers', () => {
		expect(canInvite(member, privat, offen)).toBe(false);
		expect(canInvite(member, { ...privat, membersCanInvite: true }, offen)).toBe(true);
	});

	it('verlangt, dass man selbst mitmacht', () => {
		const erlaubt = { ...privat, membersCanInvite: true };
		expect(canInvite(member, erlaubt, { isMember: false, isOpen: true })).toBe(false);
	});

	it('gilt nicht für offene oder beendete Themen', () => {
		expect(canInvite(creator, { ...privat, restricted: false }, offen)).toBe(false);
		expect(canInvite(creator, privat, { isMember: true, isOpen: false })).toBe(false);
	});
});
