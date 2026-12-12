<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { formatShortDay, formatTime, zurichParts } from '#lib/schedule.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const when = (d: Date) => `${formatShortDay(zurichParts(d).date)} ${formatTime(d)}`;
	/** Ohne Bestätigung nach so langer Zeit gilt eine Mitteilung als verdächtig */
	const WAIT_MS = 10 * 60 * 1000;
	const late = (d: Date) => Date.now() - new Date(d).getTime() > WAIT_MS;

	const kinds: Record<string, string> = {
		thema: 'Thema',
		chat: 'Chat',
		einladung: 'Einladung',
		test: 'Test',
		sammlung: 'Sammlung',
		geraet: 'Gerät'
	};

	type Entry = (typeof data.log)[number];
	function status(e: Entry): { icon: string; text: string; tone: string } {
		if (e.status === 'skipped')
			return { icon: '⏸', text: e.detail ?? 'nicht verschickt', tone: 'muted' };
		if (e.status === 'expired')
			return { icon: '✕', text: e.detail ?? 'Gerät ungültig', tone: 'bad' };
		if (e.status === 'failed')
			return { icon: '✕', text: `Fehler: ${e.detail ?? '?'}`, tone: 'bad' };
		if (e.receivedAt)
			return { icon: '✓', text: `angekommen ${formatTime(e.receivedAt)}`, tone: 'ok' };
		return late(e.at)
			? { icon: '⚠', text: 'verschickt, keine Bestätigung', tone: 'warn' }
			: { icon: '…', text: 'unterwegs', tone: 'muted' };
	}

	/** Gerät: kam die letzte verschickte Mitteilung an? */
	function health(d: (typeof data.devices)[number]) {
		if (!d.lastSentAt) return { text: 'noch nichts verschickt', tone: 'muted' };
		const sent = new Date(d.lastSentAt).getTime();
		const got = d.lastReceivedAt ? new Date(d.lastReceivedAt).getTime() : 0;
		if (got >= sent - 60_000) return { text: `angekommen ${when(d.lastReceivedAt!)}`, tone: 'ok' };
		if (!late(d.lastSentAt)) return { text: 'unterwegs', tone: 'muted' };
		return {
			text: d.lastReceivedAt
				? `zuletzt angekommen ${when(d.lastReceivedAt)}`
				: 'noch nie bestätigt',
			tone: 'warn'
		};
	}

	function filter(key: 'person' | 'tage', value: string) {
		const next = { person: data.person ? String(data.person) : '', tage: String(data.days) };
		next[key] = value;
		const query = Object.entries(next)
			.filter(([, v]) => v)
			.map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
			.join('&');
		void goto(`?${query}`);
	}
</script>

<svelte:head><title>Push · Admin · Fotocomp</title></svelte:head>

<section class="stack" style="--gap: 12px">
	<div class="row filters">
		<select
			aria-label="Person"
			value={data.person ?? ''}
			onchange={(e) => filter('person', e.currentTarget.value)}
		>
			<option value="">Alle Personen</option>
			{#each data.people as p (p.id)}<option value={p.id}>{p.name}</option>{/each}
		</select>
		<select
			aria-label="Zeitraum"
			value={data.days}
			onchange={(e) => filter('tage', e.currentTarget.value)}
		>
			{#each data.dayChoices as d (d)}
				<option value={d}>{d === 1 ? 'Letzter Tag' : `Letzte ${d} Tage`}</option>
			{/each}
		</select>
	</div>
	<p class="muted small">
		«Angekommen» meldet das Gerät selbst, sobald die Mitteilung erscheint – nicht, ob sie gelesen
		wurde. Geräte bestätigen erst, nachdem die App einmal mit der neuen Version geöffnet wurde.
		Geräte ohne Bestätigung seit 30 Tagen werden automatisch entfernt; öffnet die Person die App,
		meldet sich ein noch funktionierendes Gerät von selbst wieder an.
	</p>
</section>

<section class="stack" style="--gap: 10px">
	<h2>Geräte</h2>
	{#if data.devices.length}
		<div class="scroll">
			<table>
				<thead>
					<tr><th>Person</th><th>Gerät</th><th>Seit</th><th>Letzte Mitteilung</th><th></th></tr>
				</thead>
				<tbody>
					{#each data.devices as d (d.id)}
						{@const h = health(d)}
						<tr>
							<td>{d.name}</td>
							<td>{d.device ?? 'Gerät'}</td>
							<td class="muted">{when(d.since)}</td>
							<td class={h.tone}>{h.text}</td>
							<td>
								<form
									method="POST"
									action="?/remove"
									use:enhance={({ cancel }) => {
										if (!confirm(`${d.device ?? 'Gerät'} von ${d.name} entfernen?`)) cancel();
									}}
								>
									<input type="hidden" name="id" value={d.id} />
									<button class="btn small ghost">Entfernen</button>
								</form>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{:else}
		<p class="muted">Keine Geräte mit Push.</p>
	{/if}

	<form method="POST" action="?/test" class="row test" use:enhance>
		<select name="person" aria-label="Person für den Test" value={data.person ?? ''}>
			<option value="">Person wählen …</option>
			{#each data.people as p (p.id)}<option value={p.id}>{p.name}</option>{/each}
		</select>
		<button class="btn small">Test-Push senden</button>
	</form>
	{#if form?.error}<p class="error">{form.error}</p>{/if}
	{#if form && 'tested' in form}
		<p class="muted small">
			{form.tested === 1 ? 'An 1 Gerät verschickt.' : `An ${form.tested} Geräte verschickt.`} Das Ergebnis
			erscheint unten im Protokoll.
		</p>
	{/if}
</section>

<section class="stack" style="--gap: 10px">
	<h2>Protokoll</h2>
	{#if data.log.length}
		<div class="scroll">
			<table>
				<thead>
					<tr>
						<th>Zeit</th><th>Person · Gerät</th><th>Art</th><th>Mitteilung</th><th>Ergebnis</th>
					</tr>
				</thead>
				<tbody>
					{#each data.log as e (e.id)}
						{@const s = status(e)}
						<tr>
							<td class="muted nowrap">{when(e.at)}</td>
							<td>
								{e.name}{#if e.device}<span class="muted"> · {e.device}</span>{/if}
							</td>
							<td class="muted">{kinds[e.kind] ?? e.kind}</td>
							<td class="title">{e.title}</td>
							<td class={s.tone}><span aria-hidden="true">{s.icon}</span> {s.text}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		{#if data.log.length === 300}
			<p class="muted small">Es werden die neuesten 300 Einträge gezeigt.</p>
		{/if}
	{:else}
		<p class="muted">Keine Einträge in diesem Zeitraum.</p>
	{/if}
</section>

<style>
	h2 {
		font-size: 18px;
	}

	p {
		margin: 0;
	}

	.filters,
	.test {
		--gap: 8px;
	}

	.filters select,
	.test select {
		width: auto;
		height: 44px;
		padding-block: 0;
	}

	.scroll {
		overflow-x: auto;
	}

	.nowrap {
		white-space: nowrap;
	}

	.title {
		min-width: 180px;
	}

	.ok {
		color: var(--ok);
	}

	.warn {
		color: var(--accent);
	}

	.bad {
		color: var(--danger);
	}
</style>
