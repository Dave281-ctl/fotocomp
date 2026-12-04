/**
 * Wer darf ein Thema sehen? Offene Themen alle, Themen «nur für Einzelne» nur
 * die ausgewählten Personen. Für alle anderen existiert das Thema nicht:
 * weder in Listen noch in Galerie, Profilen oder über einen direkten Link.
 *
 * Ausnahme: Admins erreichen jedes Thema über Admin → Themen, damit es sich
 * verwalten lässt. In ihren eigenen Listen erscheint es aber nicht.
 */
import { and, eq, inArray, isNull, notInArray, or, sql, type SQL } from 'drizzle-orm';
import { db } from './db.ts';
import {
	notificationsSent,
	themeAccess,
	themeMembers,
	themes,
	users,
	type Theme,
	type User
} from './schema.ts';

/** Bedingung für Abfragen auf `themes`: nur was diese Person sehen darf. */
export function visibleThemes(userId: number): SQL {
	return or(
		eq(themes.restricted, false),
		sql`exists (select 1 from ${themeAccess} where ${themeAccess.themeId} = ${themes.id} and ${themeAccess.userId} = ${userId})`
	)!;
}

/** Ist die Person für das Thema zugelassen (Mitmachen, eigene Listen)? */
export async function isAllowed(themeId: number, userId: number) {
	const [row] = await db
		.select({ id: themes.id })
		.from(themes)
		.where(and(eq(themes.id, themeId), visibleThemes(userId)));
	return !!row;
}

/** Darf die Person das Thema über einen direkten Link öffnen? */
export async function canSeeTheme(themeId: number, user: Pick<User, 'id' | 'role'>) {
	return user.role === 'admin' || isAllowed(themeId, user.id);
}

/** Themen, die diese Person nicht sehen darf. */
export async function hiddenThemeIds(userId: number): Promise<number[]> {
	const rows = await db
		.select({ id: themes.id })
		.from(themes)
		.where(sql`not ${visibleThemes(userId)}`);
	return rows.map((r) => r.id);
}

// --------------------------------------------------------------- Formular

export interface AccessInput {
	restricted: boolean;
	people: number[];
	/** Dürfen Mitmachende weitere Personen einladen? */
	membersCanInvite: boolean;
}

/** Alle Personen zum Ankreuzen. */
export async function selectablePeople() {
	return db
		.select({ id: users.id, name: users.name })
		.from(users)
		.where(eq(users.disabled, false))
		.orderBy(users.name);
}

/** Wer ist angekreuzt? Bei offenen Themen als Vorschlag, wer schon mitmacht. */
export async function currentAccess(theme: Theme): Promise<AccessInput> {
	const rows = theme.restricted
		? await db
				.select({ id: themeAccess.userId })
				.from(themeAccess)
				.where(eq(themeAccess.themeId, theme.id))
		: await db
				.select({ id: themeMembers.userId })
				.from(themeMembers)
				.where(and(eq(themeMembers.themeId, theme.id), isNull(themeMembers.leftAt)));
	return {
		restricted: theme.restricted,
		people: rows.map((r) => r.id),
		membersCanInvite: theme.membersCanInvite
	};
}

export function parseAccess(form: FormData): { access: AccessInput; error?: string } {
	const restricted = form.get('participants') === 'some';
	const access = {
		restricted,
		people: [...new Set(form.getAll('people').map(Number))].filter((n) => Number.isInteger(n)),
		membersCanInvite: restricted && form.get('membersCanInvite') === 'on'
	};
	return access.restricted && access.people.length === 0
		? { access, error: 'Bitte mindestens eine Person ankreuzen.' }
		: { access };
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Speichert die Auswahl. Wer das Thema erstellt hat, gehört immer dazu. Wer
 * nicht (mehr) zugelassen ist, macht auch nicht mehr mit. `by` ist, wer speichert.
 */
export async function saveAccess(
	tx: Tx,
	themeId: number,
	creatorId: number | null,
	access: AccessInput,
	by: number
) {
	await tx
		.update(themes)
		.set({ restricted: access.restricted, membersCanInvite: access.membersCanInvite })
		.where(eq(themes.id, themeId));
	if (!access.restricted) {
		await tx.delete(themeAccess).where(eq(themeAccess.themeId, themeId));
		return;
	}

	const wanted = [...access.people, ...(creatorId === null ? [] : [creatorId])];
	const existing = await tx.select({ id: users.id }).from(users).where(inArray(users.id, wanted));
	const ids = existing.map((u) => u.id);
	// Wer abgewählt ist und später wieder eingeladen wird, bekommt nochmals eine Mitteilung
	const removed = (
		await tx
			.select({ id: themeAccess.userId })
			.from(themeAccess)
			.where(eq(themeAccess.themeId, themeId))
	).filter((r) => !ids.includes(r.id));
	if (removed.length) {
		await tx.delete(notificationsSent).where(
			inArray(
				notificationsSent.key,
				removed.map((r) => `push:invite:${themeId}:${r.id}`)
			)
		);
	}
	// Antworten auf frühere Einladungen bleiben erhalten; nur neue Personen werden eingeladen
	await tx
		.delete(themeAccess)
		.where(
			and(
				eq(themeAccess.themeId, themeId),
				ids.length ? notInArray(themeAccess.userId, ids) : undefined
			)
		);
	if (ids.length) {
		await tx
			.insert(themeAccess)
			.values(
				ids.map((userId) => ({
					themeId,
					userId,
					answer: userId === creatorId ? ('accepted' as const) : null,
					invitedBy: userId === creatorId ? null : by
				}))
			)
			.onConflictDoNothing();
	}
	await tx
		.update(themeMembers)
		.set({ leftAt: new Date() })
		.where(
			and(
				eq(themeMembers.themeId, themeId),
				isNull(themeMembers.leftAt),
				ids.length ? notInArray(themeMembers.userId, ids) : undefined
			)
		);
}

// --------------------------------------------------------------- Weitere einladen

/** Wer noch nicht eingeladen ist (und ein Konto hat), zum Ankreuzen. */
export async function invitablePeople(themeId: number) {
	const invited = db
		.select({ id: themeAccess.userId })
		.from(themeAccess)
		.where(eq(themeAccess.themeId, themeId));
	return db
		.select({ id: users.id, name: users.name })
		.from(users)
		.where(and(eq(users.disabled, false), notInArray(users.id, invited)))
		.orderBy(users.name);
}

/**
 * Lädt weitere Personen ein – nur hinzufügen, nie entfernen. Wer schon
 * eingeladen ist (auch wer abgelehnt hat), bleibt, wie er ist.
 * Liefert die Zahl der neu Eingeladenen.
 */
export async function addInvitations(themeId: number, people: number[], by: number) {
	const allowed = new Set((await invitablePeople(themeId)).map((p) => p.id));
	const ids = people.filter((id) => allowed.has(id));
	if (!ids.length) return 0;
	const rows = await db
		.insert(themeAccess)
		.values(ids.map((userId) => ({ themeId, userId, invitedBy: by })))
		.onConflictDoNothing()
		.returning({ id: themeAccess.userId });
	return rows.length;
}
