<script lang="ts">
	import { Smartphone } from '@lucide/svelte';
</script>

<!--
	Fotocomp bleibt am Handy im Hochformat. Android sperrt die Drehung über das Manifest;
	das iPhone erlaubt das keiner Web-App, dort erscheint dieser Hinweis.
-->
<div class="portrait-only" role="status">
	<Smartphone size={40} strokeWidth={1.4} />
	<strong>Bitte das Handy hochkant halten</strong>
</div>

<style>
	.portrait-only {
		display: none;
	}

	/* Nur Handys im Querformat. Das Seitenverhältnis verhindert, dass die offene Tastatur im
	   Hochformat dazuzählt; Tablets sind höher als 500 px. */
	@media (orientation: landscape) and (min-aspect-ratio: 3/2) and (max-height: 500px) and (hover: none) and (pointer: coarse) {
		.portrait-only {
			position: fixed;
			inset: 0;
			z-index: 1000;
			display: flex;
			flex-direction: column;
			align-items: center;
			justify-content: center;
			gap: 14px;
			background: var(--bg);
			color: var(--text);
		}
	}
</style>
