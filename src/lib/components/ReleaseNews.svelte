<script lang="ts">
	import { onMount } from 'svelte';
	import { X } from '@lucide/svelte';

	/**
	 * «Was ist neu» nach einem Release: Karte unten, verschwindet nach ein paar Sekunden
	 * von selbst (die Linie zeigt, wie lange noch), ✕ schliesst sofort. Solange der Finger
	 * oder die Maus darauf liegt, wartet sie. Gilt als gesehen, sobald sie erscheint.
	 */
	let { news }: { news: { version: string; title: string; points: string[] } } = $props();

	const SECONDS = 12;
	let open = $state(false);
	let paused = $state(false);

	onMount(() => {
		const timer = setTimeout(() => {
			open = true;
			void fetch('/api/neuigkeiten', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ version: news.version })
			}).catch(() => {});
		}, 800);
		return () => clearTimeout(timer);
	});
</script>

{#if open}
	<section
		class="news card"
		aria-labelledby="news-title"
		onpointerenter={() => (paused = true)}
		onpointerleave={() => (paused = false)}
		onpointerdown={() => (paused = true)}
		onpointerup={(e) => e.pointerType !== 'mouse' && (paused = false)}
		onpointercancel={() => (paused = false)}
	>
		<button class="close" onclick={() => (open = false)} aria-label="Schliessen">
			<X size={18} />
		</button>
		<h2 id="news-title">Danke, dass du Fotocomp benutzt!</h2>
		<p class="muted small">Neu in Version {news.title}:</p>
		<ul>
			{#each news.points as point (point)}<li>{point}</li>{/each}
		</ul>
		<span
			class="time"
			class:paused
			style="--seconds: {SECONDS}s"
			aria-hidden="true"
			onanimationend={() => (open = false)}
		></span>
	</section>
{/if}

<style>
	.news {
		position: fixed;
		z-index: 50;
		left: 12px;
		right: 12px;
		bottom: calc(var(--tabbar-space) + 4px);
		max-width: 420px;
		margin: 0 auto;
		display: grid;
		gap: 6px;
		padding: 16px 44px 18px 18px;
		overflow: hidden;
		border: 1px solid var(--line);
		box-shadow: 0 12px 40px rgb(0 0 0 / 0.35);
		animation: in 0.25s ease-out;
	}

	@media (min-width: 721px) {
		.news {
			left: auto;
			right: 24px;
			bottom: 24px;
			width: 380px;
		}
	}

	h2 {
		font-size: 16px;
		line-height: 1.3;
	}

	p {
		margin: 0;
	}

	ul {
		display: grid;
		gap: 4px;
		margin: 4px 0 0;
		padding-left: 18px;
		font-size: 14px;
		line-height: 1.4;
	}

	.close {
		position: absolute;
		top: 6px;
		right: 6px;
		display: grid;
		place-items: center;
		width: 36px;
		height: 36px;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: none;
		color: var(--muted);
		cursor: pointer;
	}

	.close:hover {
		background: var(--surface-2);
		color: var(--text);
	}

	/* Läuft ab: am Ende schliesst sich die Karte (animationend) */
	.time {
		position: absolute;
		left: 0;
		bottom: 0;
		height: 3px;
		width: 100%;
		background: var(--accent);
		transform-origin: left;
		animation: shrink var(--seconds) linear forwards;
	}

	.time.paused {
		animation-play-state: paused;
	}

	@keyframes shrink {
		to {
			transform: scaleX(0);
		}
	}

	@keyframes in {
		from {
			transform: translateY(16px);
			opacity: 0;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.news {
			animation: none;
		}
	}
</style>
