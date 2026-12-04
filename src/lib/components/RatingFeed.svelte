<script lang="ts">
	import { photoSrc, photoSrcset } from '../media.ts';
	import type { FeedPhoto } from '../types.ts';
	import Stars from './Stars.svelte';

	/** Fotos zum Bewerten: eins nach dem anderen, unbeschnitten, darunter nur die Sterne. */
	let {
		photos,
		onopen,
		onrate
	}: {
		photos: FeedPhoto[];
		onopen: (photo: FeedPhoto) => void;
		onrate: (photo: FeedPhoto, stars: number) => void;
	} = $props();
</script>

<div class="feed">
	{#each photos as photo, i (photo.id)}
		<figure>
			<button class="image" onclick={() => onopen(photo)} aria-label="Foto gross anzeigen">
				<img
					src={photoSrc(photo.id)}
					srcset={photoSrcset(photo.id)}
					sizes="(max-width: 720px) 100vw, 720px"
					width={photo.width}
					height={photo.height}
					alt=""
					loading={i < 2 ? 'eager' : 'lazy'}
					style="--ratio: {photo.width / photo.height}"
				/>
			</button>
			<figcaption>
				{#if photo.isOwn}
					<span class="muted small">Dein Foto</span>
				{:else}
					<Stars value={photo.myStars} size={32} onrate={(s) => onrate(photo, s)} />
				{/if}
			</figcaption>
		</figure>
	{/each}
</div>

<style>
	.feed {
		display: grid;
		gap: 44px;
	}

	figure {
		margin: 0;
	}

	.image {
		display: block;
		width: 100%;
		padding: 0;
		border: 0;
		background: none;
		cursor: zoom-in;
	}

	/* Ganzes Foto, nie beschnitten: Hochformate werden schmaler, damit Foto und
	   Sterne zusammen auf den Bildschirm passen */
	img {
		display: block;
		width: min(100%, calc(72svh * var(--ratio)));
		height: auto;
		margin: 0 auto;
	}

	figcaption {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 48px;
		margin-top: 12px;
	}

	figcaption :global(.stars) {
		gap: 10px;
	}
</style>
