<script lang="ts">
	import type { Snippet } from 'svelte';

	/**
	 * Fenster, das am Handy von unten hochkommt (am Computer in der Mitte).
	 * Schliesst mit Escape, einem Tipp daneben oder über `onclose`.
	 * `fill`: feste Höhe, damit oben nichts verrutscht (z.B. beim Suchen);
	 * der Inhalt mit `flex: 1` füllt den Rest und scrollt selbst.
	 */
	let {
		open,
		title,
		fill = false,
		onclose,
		children
	}: {
		open: boolean;
		title: string;
		fill?: boolean;
		onclose: () => void;
		children: Snippet;
	} = $props();

	const id = $props.id();
	let dialog = $state<HTMLDialogElement>();

	$effect(() => {
		if (!dialog) return;
		if (open && !dialog.open) dialog.showModal();
		else if (!open && dialog.open) dialog.close();
	});
</script>

<!-- Tipp auf den abgedunkelten Rand schliesst; Escape erledigt der Browser -->
<!-- Fokus aufs Fenster, nicht aufs erste Feld: sonst springt am Handy die Tastatur auf -->
<dialog
	tabindex="-1"
	autofocus
	bind:this={dialog}
	class:fill
	aria-labelledby="{id}-title"
	{onclose}
	onclick={(e) => {
		if (e.target === dialog) onclose();
	}}
>
	<div class="sheet">
		<span class="grip" aria-hidden="true"></span>
		<h2 id="{id}-title">{title}</h2>
		{@render children()}
	</div>
</dialog>

<style>
	dialog {
		box-sizing: border-box;
		width: 100%;
		max-width: 560px;
		max-height: 85dvh;
		margin: auto auto 0;
		padding: 0;
		border: 0;
		border-radius: var(--radius) var(--radius) 0 0;
		background: var(--surface);
		color: var(--text);
		overflow-y: auto;
	}

	dialog.fill {
		height: min(85dvh, 640px);
		overflow: hidden;
	}

	.fill .sheet {
		height: 100%;
		min-height: 0;
	}

	dialog[open] {
		animation: up 0.2s ease-out;
	}

	dialog:focus {
		outline: none;
	}

	dialog::backdrop {
		background: rgb(0 0 0 / 0.6);
	}

	.sheet {
		display: flex;
		flex-direction: column;
		gap: 14px;
		padding: 10px 20px calc(20px + env(safe-area-inset-bottom));
	}

	.grip {
		align-self: center;
		width: 40px;
		height: 5px;
		border-radius: 999px;
		background: var(--line);
	}

	h2 {
		font-size: 20px;
		line-height: 1.2;
		overflow-wrap: anywhere;
	}

	@keyframes up {
		from {
			transform: translateY(40px);
			opacity: 0;
		}
	}

	/* Computer: in der Mitte, rundum abgerundet */
	@media (min-width: 721px) {
		dialog {
			margin: auto;
			width: min(440px, calc(100vw - 48px));
			border-radius: var(--radius);
		}

		.grip {
			display: none;
		}

		.sheet {
			padding: 24px;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		dialog[open] {
			animation: none;
		}
	}
</style>
