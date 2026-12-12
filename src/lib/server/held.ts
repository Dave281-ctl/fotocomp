/**
 * «Nicht stören»: Mitteilungen zurückhalten. Verschickt werden sie gesammelt in
 * jobs.ts (sendHeld), sobald die Ruhezeit der Person vorbei ist.
 */
import { and, eq } from 'drizzle-orm';
import type { MailEvent } from '../mail-texts.ts';
import { isQuiet, resolveQuiet, type QuietPrefs } from '../notify.ts';
import { zurichParts } from '../schedule.ts';
import { db } from './db.ts';
import { heldNotifications } from './schema.ts';

/** Hat die Person jetzt «Nicht stören»? */
export function quietNow(stored: Partial<QuietPrefs> | null | undefined, t = new Date()) {
	return isQuiet(resolveQuiet(stored), zurichParts(t).hour);
}

/** Themen-Ereignis zurückhalten (Push oder Mail). */
export async function holdEvent(
	userId: number,
	channel: 'push' | 'mail',
	item: { event: MailEvent; path: string }
) {
	await db
		.insert(heldNotifications)
		.values({ userId, channel, event: item.event, path: item.path });
}

/** Chat vormerken: pro Person und Chat nur einmal. */
export async function holdChat(userId: number, chatId: number) {
	const [existing] = await db
		.select({ id: heldNotifications.id })
		.from(heldNotifications)
		.where(and(eq(heldNotifications.userId, userId), eq(heldNotifications.chatId, chatId)));
	if (!existing) {
		await db.insert(heldNotifications).values({ userId, channel: 'push', chatId });
	}
}
