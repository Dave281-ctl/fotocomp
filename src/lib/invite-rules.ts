/**
 * Wer darf zu einem Thema «nur für Einzelne» weitere Personen einladen?
 * Reine Funktion für Server und Tests.
 *
 * - Wer das Thema erstellt hat und Admins: immer (auch entfernen, über «Bearbeiten»).
 * - Mitmachende: nur, wenn es der Ersteller erlaubt – und nur hinzufügen.
 * - Offene Themen brauchen keine Einladung, beendete keine neuen Leute mehr.
 */
export function canInvite(
	user: { id: number; role: string },
	theme: { restricted: boolean; membersCanInvite: boolean; createdBy: number | null },
	{ isMember, isOpen }: { isMember: boolean; isOpen: boolean }
): boolean {
	if (!theme.restricted || !isOpen) return false;
	if (user.role === 'admin' || theme.createdBy === user.id) return true;
	return theme.membersCanInvite && isMember;
}
