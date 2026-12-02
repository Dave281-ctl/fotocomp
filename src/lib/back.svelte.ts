import { afterNavigate, beforeNavigate } from '$app/navigation';

/**
 * Zurück-Knöpfe führen dorthin, wo man herkam (nicht an ein festes Ziel).
 * Pro Seite merken wir uns die vorherige Seite samt Namen («Heute», «Themen» …).
 * Wer eine Seite direkt öffnet (Link von aussen, neu geladen), bekommt das
 * feste Ziel des Knopfs als Rückfall.
 */
type Entry = { href: string; label: string };

const previous = $state<Record<string, Entry>>({});

/** Nach Formularen (Thema anlegen/bearbeiten) nicht dorthin zurück */
const SKIP = /\/(neu|bearbeiten)$/;

/** Einmal im Layout aufrufen. */
export function trackBack() {
	let leaving = '';
	beforeNavigate(() => {
		// Seitenname aus dem Titel, z. B. «Heute · Fotocomp» → «Heute»
		const name = document.title.split(' · ')[0].trim();
		leaving = name && name !== 'Fotocomp' && name.length <= 22 ? name : 'Zurück';
	});
	afterNavigate(({ from, to, type }) => {
		if (!from || !to || type === 'popstate') return;
		// Blättern innerhalb derselben Seite (Filter, Fotos) zählt nicht
		if (from.url.pathname === to.url.pathname) return;
		if (SKIP.test(from.url.pathname)) {
			delete previous[to.url.pathname];
			return;
		}
		previous[to.url.pathname] = { href: from.url.pathname + from.url.search, label: leaving };
	});
}

/** Wohin der Zurück-Knopf auf dieser Seite führt. */
export function backTarget(pathname: string, fallback: Entry): Entry & { history: boolean } {
	const entry = previous[pathname];
	return entry ? { ...entry, history: true } : { ...fallback, history: false };
}

/** Klick auf einen Zurück-Knopf: mit Vorgeschichte im Verlauf zurück, sonst dem Link folgen. */
export function goBack(e: MouseEvent, target: { history: boolean }) {
	if (!target.history || e.metaKey || e.ctrlKey || e.shiftKey) return;
	e.preventDefault();
	history.back();
}
