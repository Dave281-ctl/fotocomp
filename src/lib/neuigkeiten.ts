/**
 * «Was ist neu»: kurze Mitteilung nach einem stabilen Release (siehe ReleaseNews.svelte).
 *
 * Pro Version höchstens 3 kurze Punkte – nur, was wirklich alle kennen sollten.
 * Ohne Eintrag erscheint nichts (z.B. bei reinen Fehlerbehebungen).
 * Die Beta-Instanz zeigt den Eintrag der geplanten Version (0.11.0-beta.6 → 0.11.0).
 */
import { compareVersions, parseVersion } from '../../scripts/semver.js';

export const RELEASE_NEWS: Record<string, string[]> = {
	'0.11.0': [
		'«Hochladen» bleibt am Handy unten immer sichtbar.',
		'Thema verlassen oder Leute einladen: direkt oben auf der Themenseite.',
		'Chat: Der Titel bleibt beim Tippen sichtbar.'
	],
	'0.12.0': [
		'«Nicht stören» selbst wählen: Profil → Mitteilungen. Verpasstes kommt danach gesammelt.'
	]
};

/** «v0.11.0-beta.6» → «0.11.0»; keine Versionsnummer (z.B. «dev») → null */
export function releaseKey(version: string): string | null {
	return parseVersion(version)?.core.join('.') ?? null;
}

/**
 * Neuigkeiten für die installierte Version – oder null, wenn es keine gibt oder die
 * Person sie (oder eine neuere Version) schon gesehen hat.
 */
export function releaseNews(
	version: string,
	seen: string | null,
	news: Record<string, string[]> = RELEASE_NEWS
): { version: string; title: string; points: string[] } | null {
	const key = releaseKey(version);
	if (!key || !news[key]?.length) return null;
	if (seen && compareVersions(seen, key) >= 0) return null;
	return { version: key, title: key.split('.').slice(0, 2).join('.'), points: news[key] };
}
