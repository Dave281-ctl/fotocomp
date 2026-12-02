<script lang="ts">
	import { scrollY } from 'svelte/reactivity/window';
	import { page } from '$app/state';

	/**
	 * Handy, als App: ruhige Fläche hinter der Statusleiste, damit gescrollter Inhalt
	 * nicht halb lesbar darunter hängt. Über Titelbildern erst nach dem Bild.
	 */
	const overImage = $derived(!!page.data.header && (scrollY.current ?? 0) < 300);
</script>

<div class="statusbar" class:off={overImage} aria-hidden="true"></div>

<style>
	.statusbar {
		position: fixed;
		z-index: 25;
		top: 0;
		left: 0;
		right: 0;
		height: var(--safe-top);
		background: var(--bg);
		pointer-events: none;
		transition: opacity 0.2s;
	}

	.off {
		opacity: 0;
	}

	@media (min-width: 721px) {
		.statusbar {
			display: none;
		}
	}
</style>
