/**
 * Push-Mitteilungen (Web Push). Die Schlüssel (VAPID) erzeugt die App beim
 * ersten Gebrauch selbst und speichert sie in der Datenbank – nichts einzurichten.
 * Der Inhalt ist verschlüsselt; Apple, Google & Co. leiten ihn nur weiter.
 */
import { randomUUID } from 'node:crypto';
import { and, eq, inArray, isNull, lt, or, sql } from 'drizzle-orm';
import webpush from 'web-push';
import { config } from './config.ts';
import { db } from './db.ts';
import { pushLog, pushSubscriptions, settings } from './schema.ts';

/** Art der Mitteilung fürs Protokoll */
export type PushKind = 'thema' | 'chat' | 'einladung' | 'test' | 'sammlung';

/** So lange bleiben Einträge im Push-Protokoll (etwas länger als STALE_DAYS, damit messbar) */
const LOG_DAYS = 35;

/** Gerät ohne jede Empfangsbestätigung so lange → gilt als tot und wird entfernt */
const STALE_DAYS = 30;
/** … aber nur, wenn ihm in dieser Zeit mindestens so viele Mitteilungen geschickt wurden */
const STALE_MIN_SENT = 3;
const DAY = 24 * 60 * 60 * 1000;

export interface PushMessage {
	title: string;
	body: string;
	/** Seite, die beim Antippen geöffnet wird */
	url: string;
	/** Gleiche Tags ersetzen sich (z.B. mehrere Erinnerungen) */
	tag?: string;
	/** Fürs Protokoll */
	kind: PushKind;
}

const VAPID_KEY = 'vapid';
let vapid: { publicKey: string; privateKey: string } | undefined;

async function getVapid() {
	if (vapid) return vapid;
	const read = async () =>
		(await db.select().from(settings).where(eq(settings.key, VAPID_KEY)))[0]?.value;
	let stored = await read();
	if (!stored) {
		await db
			.insert(settings)
			.values({ key: VAPID_KEY, value: JSON.stringify(webpush.generateVAPIDKeys()) })
			.onConflictDoNothing();
		stored = await read();
	}
	vapid = JSON.parse(stored!) as { publicKey: string; privateKey: string };
	return vapid;
}

/**
 * Kontakt für die Push-Dienste: die Adresse der Plattform (nur https erlaubt),
 * sonst die Absenderadresse der Mails.
 */
function vapidSubject() {
	if (config.origin.startsWith('https://')) return config.origin;
	const mail = config.smtp.from.match(/<([^>]+)>/)?.[1] ?? config.smtp.from;
	return `mailto:${mail.trim()}`;
}

export async function vapidPublicKey() {
	return (await getVapid()).publicKey;
}

export async function saveSubscription(
	userId: number,
	sub: { endpoint: string; keys: { p256dh: string; auth: string } },
	device: string | null
) {
	const values = { userId, endpoint: sub.endpoint, ...sub.keys, device };
	await db
		.insert(pushSubscriptions)
		.values(values)
		.onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: values });
}

export async function removeSubscription(userId: number, endpoint: string) {
	await db
		.delete(pushSubscriptions)
		.where(and(eq(pushSubscriptions.userId, userId), eq(pushSubscriptions.endpoint, endpoint)));
}

/** Welche dieser Personen haben mindestens ein Gerät mit Push? */
export async function usersWithPush(userIds: number[]) {
	if (userIds.length === 0) return new Set<number>();
	const rows = await db
		.selectDistinct({ userId: pushSubscriptions.userId })
		.from(pushSubscriptions)
		.where(inArray(pushSubscriptions.userId, userIds));
	return new Set(rows.map((r) => r.userId));
}

/**
 * Schickt eine Mitteilung an alle Geräte einer Person und hält jeden Versuch im
 * Protokoll fest. Jede Mitteilung trägt eine Kennung, mit der das Gerät den Empfang
 * meldet (siehe service-worker). Liefert die Anzahl erreichter Geräte.
 */
export async function sendPush(userId: number, message: PushMessage) {
	const keys = await getVapid();
	const subs = await db
		.select()
		.from(pushSubscriptions)
		.where(eq(pushSubscriptions.userId, userId));
	if (subs.length === 0) {
		await logSkipped(userId, message.kind, message.title, 'kein Gerät angemeldet');
		return 0;
	}
	const { kind, ...content } = message;
	let reached = 0;
	for (const sub of subs) {
		const receipt = randomUUID();
		// Zuerst eintragen: Die Empfangsbestätigung kann sehr schnell zurückkommen
		const [entry] = await db
			.insert(pushLog)
			.values({
				userId,
				subscriptionId: sub.id,
				device: sub.device,
				kind,
				title: message.title,
				status: 'sent',
				receipt
			})
			.returning({ id: pushLog.id });
		const payload = JSON.stringify({ ...content, url: `${config.origin}${message.url}`, receipt });
		try {
			await webpush.sendNotification(
				{ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
				payload,
				{
					vapidDetails: { subject: vapidSubject(), ...keys },
					TTL: 12 * 60 * 60,
					urgency: 'normal'
				}
			);
			reached++;
			await db
				.update(pushSubscriptions)
				.set({ lastSentAt: new Date() })
				.where(eq(pushSubscriptions.id, sub.id));
		} catch (e) {
			const status = (e as { statusCode?: number }).statusCode;
			// Gerät hat Push widerrufen oder die App gelöscht
			const expired = status === 404 || status === 410;
			await db
				.update(pushLog)
				.set({
					status: expired ? 'expired' : 'failed',
					detail: expired
						? `Gerät ungültig (${status}), entfernt`
						: String(status ?? (e as Error).message ?? e).slice(0, 200)
				})
				.where(eq(pushLog.id, entry.id));
			if (expired) {
				await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, sub.id));
			} else {
				console.error(`Push an ${sub.device ?? 'Gerät'} fehlgeschlagen:`, status ?? e);
			}
		}
	}
	return reached;
}

/** Bewusst nicht verschickt (z.B. «Nicht stören», Chat stumm): nur fürs Protokoll. */
export async function logSkipped(userId: number, kind: PushKind, title: string, reason: string) {
	await db
		.insert(pushLog)
		.values({ userId, kind, title, status: 'skipped', detail: reason })
		.catch((e) => console.error('Push-Protokoll:', e));
}

/** Das Gerät meldet: Mitteilung angekommen. Liefert false bei unbekannter Kennung. */
export async function markReceived(receipt: string, at = new Date()) {
	const [entry] = await db
		.update(pushLog)
		.set({ receivedAt: at })
		.where(and(eq(pushLog.receipt, receipt), isNull(pushLog.receivedAt)))
		.returning({ subscriptionId: pushLog.subscriptionId });
	if (!entry) return false;
	if (entry.subscriptionId) {
		await db
			.update(pushSubscriptions)
			.set({ lastReceivedAt: at })
			.where(eq(pushSubscriptions.id, entry.subscriptionId));
	}
	return true;
}

/** Protokolleinträge älter als 35 Tage löschen. */
export async function purgePushLog(t = new Date()) {
	await db.delete(pushLog).where(lt(pushLog.createdAt, new Date(t.getTime() - LOG_DAYS * DAY)));
}

/** Gerät entfernen und im Protokoll festhalten, warum. Liefert false, wenn es das Gerät nicht gibt. */
export async function removeDevice(id: number, reason: string) {
	const [sub] = await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, id)).returning();
	if (!sub) return false;
	await db
		.insert(pushLog)
		.values({
			userId: sub.userId,
			device: sub.device,
			kind: 'geraet',
			title: 'Gerät entfernt',
			status: 'expired',
			detail: reason
		})
		.catch((e) => console.error('Push-Protokoll:', e));
	return true;
}

/**
 * Tote Geräte aufräumen: Nach einer Neuinstallation meldet sich ein iPhone mit neuer
 * Adresse an; die alte bleibt bei uns, und Apple nimmt Mitteilungen dorthin oft
 * kommentarlos an. Entfernt wird ein Gerät, dem seit mindestens 30 Tagen Mitteilungen
 * geschickt werden (mindestens 3) und das keine davon bestätigt hat. Irrt sich das,
 * meldet sich das Gerät beim nächsten Öffnen der App von selbst wieder an.
 */
export async function purgeStaleDevices(t = new Date()) {
	const cutoff = new Date(t.getTime() - STALE_DAYS * DAY);
	const stale = await db
		.select({ id: pushSubscriptions.id })
		.from(pushSubscriptions)
		.innerJoin(pushLog, eq(pushLog.subscriptionId, pushSubscriptions.id))
		.where(
			and(
				eq(pushLog.status, 'sent'),
				or(isNull(pushSubscriptions.lastReceivedAt), lt(pushSubscriptions.lastReceivedAt, cutoff)),
				// nur Versand nach der letzten Bestätigung zählt
				sql`${pushLog.createdAt} > coalesce(${pushSubscriptions.lastReceivedAt}, 'epoch'::timestamptz)`
			)
		)
		.groupBy(pushSubscriptions.id)
		.having(
			and(
				sql`count(*) >= ${STALE_MIN_SENT}`,
				sql`min(${pushLog.createdAt}) <= ${cutoff.toISOString()}::timestamptz`
			)
		);
	for (const { id } of stale) {
		await removeDevice(id, `keine Bestätigung seit ${STALE_DAYS} Tagen`);
	}
	return stale.length;
}
