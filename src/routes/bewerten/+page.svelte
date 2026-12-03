<script lang="ts">
	import { invalidate } from '$app/navigation';
	import BackLink from '#lib/components/BackLink.svelte';
	import Lightbox from '#lib/components/Lightbox.svelte';
	import RatingFeed from '#lib/components/RatingFeed.svelte';
	import type { FeedPhoto } from '#lib/types.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// Eigene Sterne: lokal sofort zeigen und behalten, auch wenn die Seite ihre
	// Daten neu bekommt (sonst würde der alte Stand vom Laden die Anzeige überschreiben)
	let mine = $state<Record<number, number | null>>({});
	const withMine = (p: FeedPhoto): FeedPhoto => (p.id in mine ? { ...p, myStars: mine[p.id] } : p);
	// Das eigene Foto (ohne Sterne) kommt am Schluss
	const sections = $derived(
		data.sections.map((s) => ({
			...s,
			photos: s.photos.map(withMine).sort((a, b) => Number(a.isOwn) - Number(b.isOwn))
		}))
	);
	const all = $derived(sections.flatMap((s) => s.photos));

	const progress = (photos: FeedPhoto[]) => {
		const toRate = photos.filter((p) => !p.isOwn);
		return { rated: toRate.filter((p) => p.myStars !== null).length, total: toRate.length };
	};
	const overall = $derived(progress(all));

	let index = $state<number | null>(null);
	let error = $state('');

	async function rate(photo: FeedPhoto, stars: number) {
		const previous = photo.myStars;
		mine[photo.id] = stars;
		error = '';
		const res = await fetch('/api/vote', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ photoId: photo.id, stars })
		});
		if (!res.ok) {
			mine[photo.id] = previous;
			error = 'Die Bewertung konnte nicht gespeichert werden. Ist die Bewertungszeit vorbei?';
		} else {
			// Zähler bei «Heute» nachführen
			void invalidate('app:todos');
		}
	}
</script>

<svelte:head><title>Bewerten · Fotocomp</title></svelte:head>

<div class="page rating">
	<header>
		<BackLink href="/" label="Heute" />
		<div class="title">
			<h1>Bewerten</h1>
			{#if overall.total}
				<span class="count" aria-label="{overall.rated} von {overall.total} bewertet">
					<strong>{overall.rated}</strong> / {overall.total}
				</span>
			{/if}
		</div>
		{#if overall.total}
			<div class="bar" aria-hidden="true">
				<span style="width: {(overall.rated / overall.total) * 100}%"></span>
			</div>
		{/if}
	</header>

	{#if !sections.length}
		<p class="muted">
			Im Moment gibt es nichts zu bewerten. Bewertet wird ab 20:00 Uhr bis am Morgen um 05:00 Uhr,
			bei Monatsthemen drei Tage lang.
		</p>
	{:else}
		{#each sections as s (s.theme.id)}
			<section id="thema-{s.theme.id}">
				<div class="theme">
					<h2><a href="/themen/{s.theme.id}">{s.theme.title}</a></h2>
					<span class="muted small">{s.until}</span>
				</div>
				<RatingFeed
					photos={s.photos}
					onopen={(photo) => (index = all.indexOf(photo))}
					onrate={rate}
				/>
			</section>
		{/each}

		<footer class="end">
			<p class="muted small">
				{overall.total && overall.rated === overall.total
					? 'Alles bewertet, danke! Die Namen siehst du nach der Enthüllung.'
					: 'Die Namen siehst du nach der Enthüllung.'}
			</p>
			<!-- Am Ende der Fotos: nicht alles wieder hochscrollen müssen -->
			<a class="btn" href="/">Zurück zur Startseite</a>
		</footer>
		<Lightbox photos={all} bind:index voting onrate={rate} />
	{/if}

	<!-- Immer sichtbar, egal bei welchem Foto -->
	{#if error}<p class="error toast" role="alert">{error}</p>{/if}
</div>

<style>
	.rating {
		display: grid;
		gap: 36px;
		max-width: calc(720px + 2 * var(--gutter));
	}

	.title {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 16px;
		margin-top: 8px;
	}

	.count {
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}

	.count strong {
		color: var(--text);
	}

	.bar {
		height: 3px;
		margin-top: 14px;
		overflow: hidden;
		border-radius: 999px;
		background: var(--line);
	}

	.bar span {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: var(--accent);
		transition: width 0.3s ease;
	}

	section {
		min-width: 0;
		scroll-margin-top: calc(var(--header-h) + 12px);
	}

	section + section {
		margin-top: 28px;
	}

	.theme {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 16px;
		margin-bottom: 16px;
	}

	.theme h2 {
		min-width: 0;
		overflow-wrap: anywhere;
	}

	.theme span {
		flex: none;
	}

	.end {
		display: grid;
		justify-items: center;
		gap: 20px;
		text-align: center;
	}

	.toast {
		position: fixed;
		left: 50%;
		bottom: calc(var(--tabbar-space) + 8px);
		z-index: 20;
		width: max-content;
		max-width: calc(100vw - 32px);
		padding: 12px 16px;
		border-radius: var(--radius-sm);
		background: var(--surface-2);
		transform: translateX(-50%);
	}
</style>
