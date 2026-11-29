<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { onDestroy } from 'svelte';
	import { Eye } from '@lucide/svelte';
	import Avatar from './Avatar.svelte';

	/** Admin → Einstellungen: Beispieldaten laden/entfernen und als Beispielperson ansehen (nur Beta). */
	interface Summary {
		people: number;
		themes: number;
		photos: number;
		list: { id: number; name: string }[];
	}
	interface Status {
		running: boolean;
		step: string;
		progress: number;
		error: string | null;
		note: string | null;
	}
	let { summary: initial, status: initialStatus }: { summary: Summary; status: Status } = $props();

	// svelte-ignore state_referenced_locally
	let summary = $state(initial);
	// svelte-ignore state_referenced_locally
	let status = $state(initialStatus);
	let joinMe = $state(true);
	let error = $state('');
	let timer: ReturnType<typeof setInterval> | undefined;

	async function call(body: object) {
		error = '';
		const res = await fetch('/api/beispiel', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(body)
		});
		if (!res.ok) error = (await res.json().catch(() => ({}))).error ?? 'Das hat nicht geklappt.';
		return res.ok;
	}

	async function refresh() {
		const res = await fetch('/api/beispiel');
		if (!res.ok) return;
		const data = await res.json();
		status = data.status;
		summary = data.summary;
		if (!status.running) {
			clearInterval(timer);
			timer = undefined;
			await invalidateAll();
		}
	}

	async function load() {
		if (summary.people && !confirm('Die vorhandenen Beispieldaten werden ersetzt. Weiter?')) return;
		if (await call({ action: 'laden', joinMe })) {
			status = { ...status, running: true, step: 'Vorbereiten', progress: 0, error: null };
			timer = setInterval(refresh, 1000);
		}
	}

	async function remove() {
		if (!confirm('Alle Beispieldaten entfernen? Echte Daten bleiben erhalten.')) return;
		if (await call({ action: 'entfernen' })) await refresh();
	}

	async function viewAs(id: number) {
		if (await call({ action: 'ansehen', userId: id })) location.href = '/';
	}

	// Lief das Laden schon, als die Seite geöffnet wurde: weiter verfolgen
	// svelte-ignore state_referenced_locally
	if (initialStatus.running) timer = setInterval(refresh, 1000);
	onDestroy(() => clearInterval(timer));
</script>

<section id="beispieldaten" class="stack" style="--gap: 14px">
	<h2 class="legend">Beispieldaten</h2>
	<p class="muted small">
		Füllt die Beta mit einer Plattform, die seit 4 Monaten läuft: 12 Personen, 5 Themen, rund 700
		Fotos mit Bewertungen, Wochenfotos, Feedback und Chats. Alles ist als Beispiel markiert und
		lässt sich wieder entfernen – echte Daten bleiben unberührt. Mails gehen an Beispielpersonen
		nie.
	</p>
	<p class="notice small">
		Echte Personen können mitmachen: Beispielthemen beitreten, Beispielfotos bewerten, mit
		Beispielpersonen chatten. Was sie <strong>in Beispielthemen</strong> hochladen, bewerten oder schreiben,
		wird beim Entfernen aber mit gelöscht. Ihre eigenen Themen bleiben unberührt.
	</p>

	{#if status.running}
		<div class="progress" role="progressbar" aria-valuenow={Math.round(status.progress * 100)}>
			<span style="width: {Math.round(status.progress * 100)}%"></span>
		</div>
		<p class="muted small">{status.step} … {Math.round(status.progress * 100)} %</p>
	{:else}
		{#if summary.people}
			<p class="small">
				Geladen: <strong>{summary.people}</strong> Personen · <strong>{summary.themes}</strong>
				Themen · <strong>{summary.photos}</strong> Fotos
			</p>
		{/if}
		{#if status.note}<p class="notice small">{status.note}</p>{/if}
		{#if status.error}<p class="error">Laden fehlgeschlagen: {status.error}</p>{/if}
		<label class="check">
			<input type="checkbox" bind:checked={joinMe} />
			Mich in die laufenden Beispielthemen eintragen
		</label>
		<div class="row" style="--gap: 8px; flex-wrap: wrap">
			<button class="btn primary" onclick={load}>
				{summary.people ? 'Beispieldaten neu laden' : 'Beispieldaten laden'}
			</button>
			{#if summary.people}
				<button class="btn danger" onclick={remove}>Beispieldaten entfernen</button>
			{/if}
		</div>
		<p class="muted small">
			Das Laden dauert 1–3 Minuten (Bilder werden beim ersten Mal heruntergeladen).
		</p>
	{/if}
	{#if error}<p class="error">{error}</p>{/if}

	{#if summary.list.length && !status.running}
		<div class="stack" style="--gap: 8px">
			<strong class="small">Als Beispielperson ansehen</strong>
			<p class="muted small">
				Fotocomp aus Sicht einer anderen Person testen – oben erscheint dann «Zurück zu mir».
			</p>
			<ul class="people">
				{#each summary.list as p (p.id)}
					<li>
						<button class="person" onclick={() => viewAs(p.id)}>
							<Avatar name={p.name} id={p.id} size={24} />
							<span>{p.name}</span>
							<Eye size={15} />
						</button>
					</li>
				{/each}
			</ul>
		</div>
	{/if}
</section>

<style>
	p {
		margin: 0;
	}

	.legend {
		font-size: inherit;
		font-weight: 600;
		margin: 0;
	}

	.progress {
		height: 8px;
		border-radius: 999px;
		background: var(--surface-2);
		overflow: hidden;
	}

	.progress span {
		display: block;
		height: 100%;
		background: var(--accent);
		transition: width 0.4s;
	}

	.people {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
		gap: 6px;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.person {
		display: flex;
		align-items: center;
		gap: 8px;
		width: 100%;
		padding: 7px 10px;
		border: 1px solid var(--line);
		border-radius: var(--radius-sm);
		background: var(--surface);
		color: var(--text);
		font: inherit;
		font-size: 14px;
		text-align: left;
		cursor: pointer;
	}

	.person span {
		flex: 1;
	}

	.person:hover {
		border-color: var(--accent);
	}

	.person :global(svg) {
		color: var(--muted);
	}
</style>
