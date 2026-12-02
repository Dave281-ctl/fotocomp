<script lang="ts">
	import { ChevronLeft } from '@lucide/svelte';
	import { page } from '$app/state';
	import { backTarget, goBack } from '#lib/back.svelte.ts';

	/**
	 * Zurück-Knopf im Stil von «‹ Themen»: deutlich sichtbar, grosse Tippfläche.
	 * Führt dorthin, wo man herkam; href/label gelten nur, wenn die Seite direkt geöffnet wurde.
	 */
	let { href, label }: { href: string; label: string } = $props();
	const target = $derived(backTarget(page.url.pathname, { href, label }));
</script>

<a class="back" href={target.href} onclick={(e) => goBack(e, target)} data-back-link>
	<ChevronLeft size={22} strokeWidth={2.2} />{target.label}
</a>

<style>
	.back {
		display: inline-flex;
		align-items: center;
		gap: 2px;
		width: fit-content;
		min-height: 44px;
		margin-left: -8px;
		padding: 0 10px 0 2px;
		border-radius: 999px;
		color: var(--text);
		font-size: 16px;
		font-weight: 700;
		transition: background 0.15s;
	}

	.back:hover {
		background: var(--surface);
	}
</style>
