<script lang="ts">
	import { MessageCircle } from '@lucide/svelte';
</script>

<svelte:head><title>Chat · Fotocomp</title></svelte:head>

<!-- Die Liste kommt aus dem Layout; am Computer steht rechts daneben dieser Hinweis -->
<div class="pick">
	<MessageCircle size={32} strokeWidth={1.6} />
	<p>Wähle links einen Chat.</p>
</div>

<style>
	.pick {
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 10px;
		height: 100%;
		border: 1.5px dashed var(--edge);
		border-radius: var(--radius);
		color: var(--muted);
	}

	.pick p {
		margin: 0;
	}
</style>
