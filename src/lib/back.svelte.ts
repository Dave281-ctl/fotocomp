import { onMount } from 'svelte';
import { afterNavigate, beforeNavigate } from '$app/navigation';

/**
 * Zurück-Knöpfe führen immer genau einen Schritt zurück (nicht an ein festes Ziel).
 * Dazu führen wir den Verlauf der App mit: pro Eintrag die Seite, von der man kam.
 * Wer eine Seite direkt öffnet (Link von aussen), bekommt das feste Ziel des Knopfs.
 */
type Entry = { href: string; label: string };

const KEY = 'fotocomp:verlauf';
const trail = $state<{ pos: number; from: (Entry | null)[] }>({ pos: 0, from: [null] });

/** Nach Formularen und dem Anmelden nicht dorthin zurück */
const SKIP = /\/(neu|bearbeiten)$|^\/(login|registrieren|auth|willkommen)(\/|$)/;
const FOTO = /^\/foto\//;

/** Einmal im Layout aufrufen. */
export function trackBack() {
	let leaving = '';
	onMount(() => {
		// Nur beim Neuladen gilt der bisherige Verlauf noch
		const [nav] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
		if (nav?.type !== 'reload') return;
		try {
			const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
			if (saved) Object.assign(trail, saved);
		} catch {
			// nicht lesbar: es gelten die festen Ziele
		}
	});
	beforeNavigate(() => {
		// Seitenname aus dem Titel, z. B. «Heute · Fotocomp» → «Heute»
		const name = document.title.split(' · ')[0].trim();
		leaving = name && name !== 'Fotocomp' && name.length <= 22 ? name : 'Zurück';
	});
	afterNavigate((nav) => {
		const { from, to } = nav;
		if (!from || !to) return;
		if (nav.type === 'popstate') {
			trail.pos += nav.delta;
		} else {
			// Dieselbe Adresse und das Blättern zwischen Fotos ersetzen den Eintrag im Verlauf
			if (from.url.href === to.url.href) return;
			if (FOTO.test(from.url.pathname) && FOTO.test(to.url.pathname)) return;
			trail.pos += 1;
			trail.from[trail.pos] = SKIP.test(from.url.pathname)
				? null
				: { href: from.url.pathname + from.url.search, label: leaving };
			trail.from.length = trail.pos + 1;
		}
		try {
			sessionStorage.setItem(KEY, JSON.stringify(trail));
		} catch {
			// privater Modus o.ä.: geht auch ohne
		}
	});
}

/** Wohin der Zurück-Knopf auf der aktuellen Seite führt. */
export function backTarget(fallback: Entry): Entry & { history: boolean } {
	const entry = trail.from[trail.pos];
	return entry ? { ...entry, history: true } : { ...fallback, history: false };
}

/** Klick auf einen Zurück-Knopf: mit Vorgeschichte im Verlauf zurück, sonst dem Link folgen. */
export function goBack(e: MouseEvent, target: { history: boolean }) {
	if (!target.history || e.metaKey || e.ctrlKey || e.shiftKey) return;
	e.preventDefault();
	history.back();
}
