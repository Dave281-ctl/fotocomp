/**
 * Inhalte der Beispieldaten (nur Beta): Personen, Themen, Kameras, Orte,
 * Feedback und Chat-Gespräche. Hier lassen sich die Beispiele anpassen.
 */
import type { PhotoExif } from '../../types.ts';

/**
 * skill: wie gut die Fotos im Schnitt ankommen (−1 … +1)
 * activity: wie oft die Person hochlädt (0 … 1)
 * strictness: wie streng sie bewertet (+ = strenger)
 */
export const PEOPLE = [
	{ name: 'Sofia Meier', skill: 0.7, activity: 0.92, strictness: 0.2 },
	{ name: 'Marco Keller', skill: 0.35, activity: 0.85, strictness: -0.3 },
	{ name: 'Lea Brunner', skill: 0.5, activity: 0.78, strictness: 0.4 },
	{ name: 'Jonas Frei', skill: 0.1, activity: 0.9, strictness: 0 },
	{ name: 'Nina Graf', skill: 0.25, activity: 0.6, strictness: -0.2 },
	{ name: 'Luca Schmid', skill: -0.1, activity: 0.7, strictness: 0.3 },
	{ name: 'Mia Huber', skill: 0.45, activity: 0.55, strictness: -0.4 },
	{ name: 'Noah Weber', skill: -0.3, activity: 0.8, strictness: 0.1 },
	{ name: 'Elena Baumann', skill: 0.6, activity: 0.45, strictness: 0.5 },
	{ name: 'David Zimmermann', skill: 0, activity: 0.65, strictness: -0.1 },
	{ name: 'Anna Fischer', skill: 0.2, activity: 0.5, strictness: 0 },
	{ name: 'Tim Gerber', skill: -0.5, activity: 0.4, strictness: -0.5 }
] as const;

/**
 * Themen relativ zu heute (Tage). Mitglieder als Index in PEOPLE.
 * Wochenbewertung immer am Montag.
 */
export const THEMES = [
	{
		title: 'Herbstlicht',
		description: 'Das warme, tiefe Licht des Herbstes – in der Natur, in der Stadt, überall.',
		start: -122,
		end: -79,
		feedback: false,
		members: [0, 1, 2, 3, 4, 5, 7, 9]
	},
	{
		title: 'Stadt bei Nacht',
		description: 'Lichter, Spiegelungen und Menschen, wenn es dunkel wird.',
		start: -75,
		end: -34,
		feedback: false,
		members: [0, 1, 3, 5, 6, 8, 9, 10, 11]
	},
	{
		title: 'Unterwegs',
		description: 'Zeig, was dir unterwegs begegnet: Landschaften, Strassen, Menschen und Licht.',
		start: -30,
		end: null,
		feedback: true,
		members: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
	},
	{
		title: 'Licht & Schatten',
		description: 'Kontraste, Silhouetten und das Spiel von hell und dunkel.',
		start: -16,
		end: 19,
		feedback: false,
		members: [0, 2, 3, 4, 6, 8, 10]
	},
	{
		title: 'Farben',
		description: 'Ein Foto, eine Farbe – such dir jeden Tag eine aus.',
		start: 4,
		end: 40,
		feedback: false,
		members: [1, 3, 5, 7]
	}
] as const;

export const CAMERAS: PhotoExif[] = [
	{
		make: 'FUJIFILM',
		model: 'X-T5',
		lens: 'XF16-55mmF2.8 R LM WR',
		focalLength: 23,
		aperture: 5.6,
		exposureTime: 1 / 250,
		iso: 160
	},
	{
		make: 'FUJIFILM',
		model: 'X100VI',
		lens: 'FUJINON 23mmF2',
		focalLength: 23,
		focalLength35: 35,
		aperture: 2.8,
		exposureTime: 1 / 500,
		iso: 125
	},
	{
		make: 'Apple',
		model: 'iPhone 15 Pro',
		lens: 'iPhone 15 Pro back triple camera 6.765mm f/1.78',
		focalLength: 6.8,
		focalLength35: 24,
		aperture: 1.78,
		exposureTime: 1 / 120,
		iso: 64
	},
	{
		make: 'Apple',
		model: 'iPhone 16',
		lens: 'iPhone 16 back dual wide camera 5.96mm f/1.6',
		focalLength: 6,
		focalLength35: 26,
		aperture: 1.6,
		exposureTime: 1 / 180,
		iso: 80
	},
	{
		make: 'SONY',
		model: 'ILCE-7M4',
		lens: 'FE 24-70mm F2.8 GM II',
		focalLength: 35,
		aperture: 4,
		exposureTime: 1 / 500,
		iso: 100
	},
	{
		make: 'Canon',
		model: 'Canon EOS R6',
		lens: 'RF35mm F1.8 MACRO IS STM',
		focalLength: 35,
		aperture: 2.8,
		exposureTime: 1 / 160,
		iso: 400
	},
	{
		make: 'NIKON CORPORATION',
		model: 'NIKON Z 6_2',
		lens: 'NIKKOR Z 50mm f/1.8 S',
		focalLength: 50,
		aperture: 2.2,
		exposureTime: 1 / 320,
		iso: 200
	},
	{
		make: 'samsung',
		model: 'Galaxy S24',
		lens: undefined,
		focalLength: 6.3,
		focalLength35: 24,
		aperture: 1.8,
		exposureTime: 1 / 100,
		iso: 50
	}
];

/** Orte für GPS (ungefähr, in der Schweiz). */
export const PLACES: [number, number][] = [
	[47.3769, 8.5417], // Zürich
	[46.948, 7.4474], // Bern
	[47.0502, 8.3093], // Luzern
	[46.2044, 6.1432], // Genf
	[47.5596, 7.5886], // Basel
	[46.0037, 8.9511], // Lugano
	[46.6863, 7.8632], // Interlaken
	[46.0207, 7.7491], // Zermatt
	[47.4245, 9.3767], // St. Gallen
	[46.8508, 9.532] // Chur
];

/** Freundliches, konstruktives Feedback (mit Namen sichtbar nur für den Fotografen). */
export const FEEDBACK = [
	'Wunderschönes Licht! Die Linie im Vordergrund führt den Blick perfekt ins Bild.',
	'Mir gefällt die Ruhe im Bild. Vielleicht den Horizont etwas tiefer setzen?',
	'Starke Farben! Ein bisschen weniger Sättigung würde es noch natürlicher wirken lassen.',
	'Toller Moment erwischt – genau im richtigen Augenblick ausgelöst.',
	'Der Bildausschnitt ist super. Rechts würde ich noch etwas wegschneiden, dann wird es ruhiger.',
	'Schöne Tiefenschärfe, der Hintergrund lenkt überhaupt nicht ab.',
	'Wie hast du das gemacht? Das Licht wirkt fast wie gemalt.',
	'Das Motiv ist stark, nur leicht schief – ein, zwei Grad drehen und es ist perfekt.',
	'Die Spiegelung ist grossartig. Mutiger Bildschnitt!',
	'Mir gefällt die Stimmung. In Schwarzweiss könnte das auch sehr spannend sein.',
	'Gute Idee mit dem tiefen Standpunkt, das gibt dem Bild richtig Kraft.',
	'Etwas mehr Kontrast in den Schatten, dann kommt die Struktur noch besser raus.',
	'Das ist eines meiner Lieblingsfotos diese Woche!',
	'Schöne Geschichte im Bild. Man möchte wissen, wie es weitergeht.',
	'Die Komposition nach der Drittelregel funktioniert hier wunderbar.',
	'Der helle Himmel frisst ein bisschen Zeichnung – vielleicht leicht unterbelichten?',
	'Sehr gelungen! Die Farben passen perfekt zum Thema.',
	'Ich mag die Unschärfe im Vordergrund, sie macht das Bild lebendig.',
	'Spannende Perspektive – so habe ich das noch nie gesehen.',
	'Ein bisschen viel los im Bild. Mit einem engeren Ausschnitt wäre das Hauptmotiv stärker.',
	'Wow, die Details sind gestochen scharf.',
	'Das goldene Licht ist einfach wunderschön. Gute Wahl der Tageszeit!',
	'Die Leere rundherum gibt dem Motiv richtig Raum. Gefällt mir sehr.',
	'Gute Linienführung! Probier mal ein Hochformat, das könnte hier noch besser passen.',
	'Toll, wie du das Thema umgesetzt hast – ganz eigen.',
	'Ein ruhiges, schlichtes Bild. Genau das mag ich an deinen Fotos.',
	'Der Weissabgleich wirkt etwas kühl, wärmer würde die Stimmung noch verstärken.',
	'Schöne Silhouette! Vielleicht einen Schritt nach links, damit sie sich nicht mit dem Baum überschneidet.'
];

/** Gesprächsfetzen für die Themen-Chats (werden zufällig auf Personen verteilt). */
export const CHAT_LINES = [
	'Guten Morgen zusammen! Heute ist das Licht am See traumhaft ☀️',
	'Wer kommt am Samstag mit auf eine kleine Fototour?',
	'Ich bin dabei! Wo treffen wir uns?',
	'Beim Bahnhof um 9 Uhr?',
	'Passt mir 👍',
	'Ich schaffe es erst am Nachmittag, schliesse dann aber an.',
	'Hat jemand einen Tipp für Fotos bei Nebel?',
	'Kurze Belichtung, leicht überbelichten und viel Geduld 😄',
	'Gratuliere zum Tagessieg! Das Foto war wirklich stark.',
	'Danke! Ich hatte einfach Glück mit dem Licht.',
	'Das Wochenfoto ist verdient, die Komposition war perfekt.',
	'Heute habe ich fast vergessen hochzuladen 🙈',
	'Ich auch, zum Glück kam die Erinnerung.',
	'Mit welchem Objektiv fotografierst du meistens?',
	'Meistens mit dem 35er, manchmal mit dem Handy.',
	'Das Handy ist erstaunlich gut geworden.',
	'Wer hat die Spiegelung gestern fotografiert? Wunderschön!',
	'Ich finde das Thema diese Woche richtig schwierig.',
	'Gerade das macht es spannend 😉',
	'Morgen soll es schneien – perfekt für das Thema!',
	'Hat jemand schon die neue Feedback-Runde gesehen?',
	'Ja, ich mache mit. Bin gespannt auf eure Tipps.',
	'Super Bilder heute, die Bewertung war richtig schwer.',
	'Ich gebe selten fünf Sterne, aber heute musste ich.',
	'Wann startet eigentlich das nächste Thema?',
	'Bald – «Farben» ist schon angekündigt 🎨',
	'Ich habe heute ein altes Objektiv ausprobiert, sehr spannend.',
	'Zeig mal, ich bin neugierig!',
	'Danke für das Feedback, ich habe es gleich ausprobiert.',
	'Schönen Abend zusammen und viel Spass beim Bewerten! 🌙'
];

/** Erste Nachrichten in einem Einzelchat mit dir (Admin). */
export const DIRECT_LINES = [
	'Hoi! Danke, dass du Fotocomp aufgesetzt hast – macht riesig Spass.',
	'Kleine Frage: Kann man ein Foto nach 20 Uhr noch ersetzen?'
];

/** Fragen im Hilfe-Chat. */
export const HELP_QUESTIONS = [
	'Wie lade ich ein RAW-Foto vom iPhone hoch? Geht das direkt?',
	'Ich bekomme keine Push-Mitteilungen auf dem iPhone. Was muss ich einstellen?'
];

export const REACTIONS = ['👍', '❤️', '😂', '🔥', '🙏', '😮'];
