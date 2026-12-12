import { sql } from 'drizzle-orm';
import {
	boolean,
	date,
	index,
	integer,
	jsonb,
	pgTable,
	primaryKey,
	serial,
	smallint,
	text,
	timestamp,
	unique,
	uniqueIndex
} from 'drizzle-orm/pg-core';
import type { ChatKind, ChatNotifyPrefs } from '../chat-rules.ts';
import type { MailEvent } from '../mail-texts.ts';
import type { NotifyPrefs, QuietPrefs } from '../notify.ts';
import type { Rhythm } from '../schedule.ts';
import type { PhotoExif } from '../types.ts';

export type { PhotoExif };

const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();

/** Registrierte Spieler. Der erste User wird automatisch Admin. */
export const users = pgTable('users', {
	id: serial('id').primaryKey(),
	email: text('email').notNull().unique(),
	name: text('name').notNull(),
	/** Ordnername für die Originalfotos, wird bei der Registrierung einmalig gesetzt. */
	folder: text('folder').notNull().unique(),
	role: text('role', { enum: ['user', 'admin'] })
		.notNull()
		.default('user'),
	disabled: boolean('disabled').notNull().default(false),
	themePref: text('theme_pref', { enum: ['dark', 'light'] })
		.notNull()
		.default('dark'),
	feedbackDefault: boolean('feedback_default').notNull().default(true),
	showGps: boolean('show_gps').notNull().default(true),
	/** Standard für Mails, solange keine eigenen Mitteilungs-Einstellungen gespeichert sind. */
	emailNotifications: boolean('email_notifications').notNull().default(true),
	/** Mitteilungen pro Art und Kanal (Push/Mail); leer = Standard (siehe notify.ts). */
	notify: jsonb('notify').$type<Partial<NotifyPrefs>>(),
	/** Beispielperson (nur Beta, Admin → Einstellungen → Beispieldaten). */
	isDemo: boolean('is_demo').notNull().default(false),
	/** Eigene Chatnachrichten nach so vielen Tagen löschen; leer = Vorgabe des Admins. */
	chatRetentionDays: integer('chat_retention_days'),
	/** Push für Chatnachrichten; leer = Standard (siehe chat-rules.ts). */
	chatNotify: jsonb('chat_notify').$type<Partial<ChatNotifyPrefs>>(),
	/** Wann «Heute» zuletzt angesehen wurde – Neuigkeiten danach gelten als neu. */
	newsSeenAt: timestamp('news_seen_at', { withTimezone: true }),
	/** «Nicht stören»: eigene Ruhezeit; leer = Standard 22–7 Uhr (siehe notify.ts). */
	quiet: jsonb('quiet').$type<Partial<QuietPrefs>>(),
	/** Zuletzt gesehene «Was ist neu»-Mitteilung, z.B. «0.11.0» (siehe neuigkeiten.ts). */
	seenRelease: text('seen_release'),
	/** Gesetzt, sobald die Einführung abgeschlossen ist. */
	onboardedAt: timestamp('onboarded_at', { withTimezone: true }),
	createdAt: createdAt()
});

/**
 * Einmalige Login-Links und -Codes. Bei einer Registrierung ist `userId` leer;
 * der User wird erst beim Bestätigen angelegt.
 */
export const loginTokens = pgTable('login_tokens', {
	id: serial('id').primaryKey(),
	email: text('email').notNull(),
	name: text('name'),
	userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }),
	invitationId: integer('invitation_id').references(() => invitations.id, {
		onDelete: 'set null'
	}),
	tokenHash: text('token_hash').notNull().unique(),
	codeHash: text('code_hash').notNull(),
	attempts: smallint('attempts').notNull().default(0),
	expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
	usedAt: timestamp('used_at', { withTimezone: true }),
	createdAt: createdAt()
});

export const sessions = pgTable('sessions', {
	/** SHA-256 des Session-Tokens im Cookie. */
	id: text('id').primaryKey(),
	userId: integer('user_id')
		.notNull()
		.references(() => users.id, { onDelete: 'cascade' }),
	expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
	createdAt: createdAt()
});

export const invitations = pgTable('invitations', {
	id: serial('id').primaryKey(),
	tokenHash: text('token_hash').notNull().unique(),
	inviterId: integer('inviter_id')
		.notNull()
		.references(() => users.id, { onDelete: 'cascade' }),
	email: text('email'),
	expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
	acceptedBy: integer('accepted_by').references(() => users.id, { onDelete: 'set null' }),
	acceptedAt: timestamp('accepted_at', { withTimezone: true }),
	createdAt: createdAt()
});

export const themes = pgTable('themes', {
	id: serial('id').primaryKey(),
	title: text('title').notNull(),
	description: text('description').notNull().default(''),
	startDate: date('start_date').notNull(),
	/** Leer = wiederkehrendes Thema ohne festes Ende. */
	endDate: date('end_date'),
	/** Nur für ausgewählte Personen (siehe theme_access), sonst für alle. */
	restricted: boolean('restricted').notNull().default(false),
	/** Nur bei `restricted`: Dürfen Mitmachende weitere Personen einladen? */
	membersCanInvite: boolean('members_can_invite').notNull().default(false),
	/** Wie oft eine Runde stattfindet (siehe schedule.ts). */
	rhythm: text('rhythm').$type<Rhythm>().notNull().default('daily'),
	/** Wochentag der Wochenbewertung, ISO: 1 = Montag … 7 = Sonntag. Leer = keine. */
	weeklyVoteDay: smallint('weekly_vote_day'),
	/** Automatische Feedback-Runden: Wochentag (ISO), Startzeit «HH:MM», Dauer in Stunden. */
	feedbackDay: smallint('feedback_day'),
	feedbackTime: text('feedback_time'),
	feedbackHours: smallint('feedback_hours').notNull().default(24),
	createdBy: integer('created_by').references(() => users.id, { onDelete: 'set null' }),
	/** Gesetzt, wenn das Thema von Hand beendet wurde. */
	endedAt: timestamp('ended_at', { withTimezone: true }),
	/** Beispielthema (nur Beta, Admin → Einstellungen → Beispieldaten). */
	isDemo: boolean('is_demo').notNull().default(false),
	createdAt: createdAt()
});

/** Wer ein Thema «nur für Einzelne» sehen und dabei mitmachen darf. */
export const themeAccess = pgTable(
	'theme_access',
	{
		themeId: integer('theme_id')
			.notNull()
			.references(() => themes.id, { onDelete: 'cascade' }),
		userId: integer('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		/** Antwort auf die Einladung, leer = noch offen. */
		answer: text('answer').$type<'accepted' | 'declined'>(),
		/** Wer eingeladen hat (für «X lädt dich ein»). Leer = wer das Thema erstellt hat. */
		invitedBy: integer('invited_by').references(() => users.id, { onDelete: 'set null' })
	},
	(t) => [primaryKey({ columns: [t.themeId, t.userId] })]
);

export const themeMembers = pgTable(
	'theme_members',
	{
		id: serial('id').primaryKey(),
		themeId: integer('theme_id')
			.notNull()
			.references(() => themes.id, { onDelete: 'cascade' }),
		userId: integer('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		feedbackAlways: boolean('feedback_always').notNull().default(false),
		joinedAt: createdAt(),
		leftAt: timestamp('left_at', { withTimezone: true })
	},
	(t) => [
		// Pro Thema höchstens eine aktive Mitgliedschaft je User.
		uniqueIndex('theme_members_active')
			.on(t.themeId, t.userId)
			.where(sql`${t.leftAt} is null`)
	]
);

export const photos = pgTable(
	'photos',
	{
		id: serial('id').primaryKey(),
		userId: integer('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		themeId: integer('theme_id')
			.notNull()
			.references(() => themes.id, { onDelete: 'cascade' }),
		/** Wettbewerbstag (Datum in Europe/Zurich). */
		day: date('day').notNull(),
		originalPath: text('original_path').notNull(),
		width: integer('width').notNull(),
		height: integer('height').notNull(),
		sizeBytes: integer('size_bytes').notNull(),
		exif: jsonb('exif').$type<PhotoExif>().notNull().default({}),
		feedbackWanted: boolean('feedback_wanted').notNull().default(true),
		createdAt: createdAt()
	},
	(t) => [unique('photos_one_per_day').on(t.userId, t.themeId, t.day)]
);

/** Tagesbewertung: 1–5 Sterne, anonym. */
export const votes = pgTable(
	'votes',
	{
		photoId: integer('photo_id')
			.notNull()
			.references(() => photos.id, { onDelete: 'cascade' }),
		voterId: integer('voter_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		stars: smallint('stars').notNull(),
		createdAt: createdAt()
	},
	(t) => [primaryKey({ columns: [t.photoId, t.voterId] })]
);

/** Wochenbewertung: jeder vergibt 3, 2 und 1 Punkt(e). */
export const weeklyVotes = pgTable(
	'weekly_votes',
	{
		themeId: integer('theme_id')
			.notNull()
			.references(() => themes.id, { onDelete: 'cascade' }),
		/** Datum des Wochenbewertungstags. */
		voteDay: date('vote_day').notNull(),
		voterId: integer('voter_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		photoId: integer('photo_id')
			.notNull()
			.references(() => photos.id, { onDelete: 'cascade' }),
		points: smallint('points').notNull()
	},
	(t) => [
		primaryKey({ columns: [t.themeId, t.voteDay, t.voterId, t.points] }),
		unique('weekly_votes_one_per_photo').on(t.themeId, t.voteDay, t.voterId, t.photoId)
	]
);

export const feedbackRounds = pgTable(
	'feedback_rounds',
	{
		id: serial('id').primaryKey(),
		themeId: integer('theme_id')
			.notNull()
			.references(() => themes.id, { onDelete: 'cascade' }),
		startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
		endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
		createdAt: createdAt()
	},
	(t) => [unique('feedback_rounds_unique_start').on(t.themeId, t.startsAt)]
);

export const feedbackRoundMembers = pgTable(
	'feedback_round_members',
	{
		roundId: integer('round_id')
			.notNull()
			.references(() => feedbackRounds.id, { onDelete: 'cascade' }),
		userId: integer('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		participating: boolean('participating').notNull()
	},
	(t) => [primaryKey({ columns: [t.roundId, t.userId] })]
);

/** Persönliches Feedback zu einem Foto; sichtbar für Fotograf und Verfasser. */
export const feedback = pgTable('feedback', {
	id: serial('id').primaryKey(),
	photoId: integer('photo_id')
		.notNull()
		.references(() => photos.id, { onDelete: 'cascade' }),
	authorId: integer('author_id')
		.notNull()
		.references(() => users.id, { onDelete: 'cascade' }),
	body: text('body').notNull(),
	createdAt: createdAt()
});

export const settings = pgTable('settings', {
	key: text('key').primaryKey(),
	value: text('value').notNull()
});

/** Merkt sich verschickte Benachrichtigungen, damit nichts doppelt gesendet wird. */
export const notificationsSent = pgTable('notifications_sent', {
	key: text('key').primaryKey(),
	sentAt: createdAt()
});

/** Geräte, die Push-Mitteilungen erlaubt haben (Web Push). */
export const pushSubscriptions = pgTable('push_subscriptions', {
	id: serial('id').primaryKey(),
	userId: integer('user_id')
		.notNull()
		.references(() => users.id, { onDelete: 'cascade' }),
	endpoint: text('endpoint').notNull().unique(),
	p256dh: text('p256dh').notNull(),
	auth: text('auth').notNull(),
	/** z.B. «iPhone» oder «Android», nur zur Anzeige */
	device: text('device'),
	createdAt: createdAt(),
	/** Zuletzt an Apple/Google übergeben bzw. auf dem Gerät angekommen (Push-Protokoll). */
	lastSentAt: timestamp('last_sent_at', { withTimezone: true }),
	lastReceivedAt: timestamp('last_received_at', { withTimezone: true })
});

/**
 * Push-Protokoll für die Fehlersuche (Admin → Push): jeder Versuch pro Gerät, auch was
 * bewusst nicht verschickt wurde (mit Grund). Einträge verschwinden nach 35 Tagen.
 */
export const pushLog = pgTable(
	'push_log',
	{
		id: serial('id').primaryKey(),
		userId: integer('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		subscriptionId: integer('subscription_id').references(() => pushSubscriptions.id, {
			onDelete: 'set null'
		}),
		/** Gerätename zum Zeitpunkt des Versands (bleibt, auch wenn das Gerät entfernt wird) */
		device: text('device'),
		/** geraet = Gerät entfernt (kein Versand) */
		kind: text('kind', {
			enum: ['thema', 'chat', 'einladung', 'test', 'sammlung', 'geraet']
		}).notNull(),
		title: text('title').notNull(),
		/** sent = übergeben, failed = abgelehnt, expired = Gerät ungültig (entfernt), skipped = bewusst nicht */
		status: text('status', { enum: ['sent', 'failed', 'expired', 'skipped'] }).notNull(),
		/** Fehlercode oder Grund fürs Auslassen (z.B. «Nicht stören») */
		detail: text('detail'),
		/** Zufällige Kennung: Damit meldet das Gerät den Empfang (ohne Anmeldung) */
		receipt: text('receipt').unique(),
		receivedAt: timestamp('received_at', { withTimezone: true }),
		createdAt: createdAt()
	},
	(t) => [index('push_log_created').on(t.createdAt), index('push_log_user').on(t.userId)]
);

/**
 * Wie oft eine Neuigkeit auf «Heute» schon gezeigt wurde. Nach zwei Besuchen
 * (oder einmal antippen) verschwindet sie. Schlüssel z.B. «result:3:2026-11-25».
 */
export const newsViews = pgTable(
	'news_views',
	{
		userId: integer('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		key: text('key').notNull(),
		views: integer('views').notNull().default(0),
		lastAt: timestamp('last_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [primaryKey({ columns: [t.userId, t.key] })]
);

// --------------------------------------------------------------- Chat

/**
 * Ein Chat: Einzelchat zwischen zwei Personen, Gruppe eines Themas oder der
 * Hilfe-Chat mit den Admins. `key` macht jeden Chat eindeutig:
 * «direct:2:5» (kleinere ID zuerst), «theme:3», «help».
 */
export const chats = pgTable('chats', {
	id: serial('id').primaryKey(),
	key: text('key').notNull().unique(),
	kind: text('kind').$type<ChatKind>().notNull(),
	themeId: integer('theme_id').references(() => themes.id, { onDelete: 'cascade' }),
	createdAt: createdAt()
});

/** Mitglieder eines Einzelchats (Themen-Chats nutzen die Teilnehmenden des Themas). */
export const chatMembers = pgTable(
	'chat_members',
	{
		chatId: integer('chat_id')
			.notNull()
			.references(() => chats.id, { onDelete: 'cascade' }),
		userId: integer('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' })
	},
	(t) => [primaryKey({ columns: [t.chatId, t.userId] })]
);

export const messages = pgTable(
	'messages',
	{
		id: serial('id').primaryKey(),
		chatId: integer('chat_id')
			.notNull()
			.references(() => chats.id, { onDelete: 'cascade' }),
		authorId: integer('author_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		body: text('body').notNull(),
		/** Zitierte Nachricht; verschwindet sie, bleibt «nicht mehr verfügbar». */
		replyToId: integer('reply_to_id'),
		createdAt: createdAt(),
		/** Danach wird die Nachricht endgültig gelöscht. */
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
		/** Gelöscht: Es bleibt «Nachricht gelöscht» stehen. */
		deletedAt: timestamp('deleted_at', { withTimezone: true })
	},
	(t) => [index('messages_chat').on(t.chatId, t.id), index('messages_expires').on(t.expiresAt)]
);

/** Eine Reaktion (Emoji) pro Person und Nachricht. */
export const messageReactions = pgTable(
	'message_reactions',
	{
		messageId: integer('message_id')
			.notNull()
			.references(() => messages.id, { onDelete: 'cascade' }),
		userId: integer('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		emoji: text('emoji').notNull()
	},
	(t) => [primaryKey({ columns: [t.messageId, t.userId] })]
);

export const messageMentions = pgTable(
	'message_mentions',
	{
		messageId: integer('message_id')
			.notNull()
			.references(() => messages.id, { onDelete: 'cascade' }),
		userId: integer('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' })
	},
	(t) => [primaryKey({ columns: [t.messageId, t.userId] }), index('mentions_user').on(t.userId)]
);

/** Bis zu welcher Nachricht jemand einen Chat gelesen hat (für die Zähler, ohne Lesebestätigung). */
export const chatReads = pgTable(
	'chat_reads',
	{
		chatId: integer('chat_id')
			.notNull()
			.references(() => chats.id, { onDelete: 'cascade' }),
		userId: integer('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		lastReadId: integer('last_read_id').notNull(),
		/** «Chat für mich löschen»: Nachrichten bis zu dieser ID sind für diese Person weg. */
		clearedUpTo: integer('cleared_up_to').notNull().default(0)
	},
	(t) => [primaryKey({ columns: [t.chatId, t.userId] })]
);

/** «Für mich löschen»: Nachricht nur im eigenen Verlauf ausgeblendet. */
export const hiddenMessages = pgTable(
	'hidden_messages',
	{
		messageId: integer('message_id')
			.notNull()
			.references(() => messages.id, { onDelete: 'cascade' }),
		userId: integer('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' })
	},
	(t) => [primaryKey({ columns: [t.messageId, t.userId] })]
);

/** Bis zu 3 angeheftete Lieblings-Chats pro Person. */
export const chatFavorites = pgTable(
	'chat_favorites',
	{
		chatId: integer('chat_id')
			.notNull()
			.references(() => chats.id, { onDelete: 'cascade' }),
		userId: integer('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		createdAt: createdAt()
	},
	(t) => [primaryKey({ columns: [t.chatId, t.userId] })]
);

/** Oben angeheftete Nachrichten (für alle im Chat, höchstens 3, mit Ablaufzeit). */
export const messagePins = pgTable(
	'message_pins',
	{
		messageId: integer('message_id')
			.primaryKey()
			.references(() => messages.id, { onDelete: 'cascade' }),
		chatId: integer('chat_id')
			.notNull()
			.references(() => chats.id, { onDelete: 'cascade' }),
		pinnedBy: integer('pinned_by')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		until: timestamp('until', { withTimezone: true }).notNull(),
		createdAt: createdAt()
	},
	(t) => [index('pins_chat').on(t.chatId)]
);

/** Stummgeschaltete Chats; `until` leer = für immer. */
export const chatMutes = pgTable(
	'chat_mutes',
	{
		chatId: integer('chat_id')
			.notNull()
			.references(() => chats.id, { onDelete: 'cascade' }),
		userId: integer('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		until: timestamp('until', { withTimezone: true })
	},
	(t) => [primaryKey({ columns: [t.chatId, t.userId] })]
);

export type Chat = typeof chats.$inferSelect;
export type Message = typeof messages.$inferSelect;

export type User = typeof users.$inferSelect;
export type Theme = typeof themes.$inferSelect;
export type Photo = typeof photos.$inferSelect;

/**
 * Während «Nicht stören» zurückgehalten: kommt am Ende der Ruhezeit gesammelt
 * (eine Push-Mitteilung bzw. eine Mail). Chat: pro Chat ein Eintrag, gezählt wird
 * beim Versand, was dann noch ungelesen ist.
 */
export const heldNotifications = pgTable(
	'held_notifications',
	{
		id: serial('id').primaryKey(),
		userId: integer('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		channel: text('channel', { enum: ['push', 'mail'] }).notNull(),
		/** Themen-Ereignis, wie es sonst verschickt worden wäre */
		event: jsonb('event').$type<MailEvent>(),
		path: text('path'),
		chatId: integer('chat_id').references(() => chats.id, { onDelete: 'cascade' }),
		createdAt: createdAt()
	},
	(t) => [index('held_user').on(t.userId)]
);
