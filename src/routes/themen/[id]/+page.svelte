<script lang="ts">
	import { backTarget, goBack } from '#lib/back.svelte.ts';
	import { enhance } from '$app/forms';
	import {
		Check,
		ChevronDown,
		ChevronLeft,
		CircleStop,
		Ellipsis,
		MessageCircle,
		Pencil,
		Search,
		Upload,
		UserPlus
	} from '@lucide/svelte';
	import Avatar from '#lib/components/Avatar.svelte';
	import BottomSheet from '#lib/components/BottomSheet.svelte';
	import Podium from '#lib/components/Podium.svelte';
	import ThemeGallery from '#lib/components/ThemeGallery.svelte';
	import { photoSrc } from '#lib/media.ts';
	import {
		WEEKDAYS,
		formatDay,
		formatShortDay,
		formatTime,
		photoLabel,
		rhythmLabel,
		themeSummary,
		zurichParts
	} from '#lib/schedule.ts';
	import type { Task } from '#lib/types.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const back = $derived(backTarget({ href: '/themen', label: 'Themen' }));
	const theme = $derived(data.theme);
	const ended = $derived(data.phase.kind === 'ended');
	const when = (d: Date) => `${formatDay(zurichParts(d).date)}, ${formatTime(d)} Uhr`;

	/** Welches Fenster von unten gerade offen ist */
	let sheet = $state<'leave' | 'invite' | 'manage' | null>(null);
	const close = () => (sheet = null);
	/** Nach dem Absenden: Fenster schliessen, Seite neu laden */
	const closeAfter =
		() =>
		async ({ update }: { update: () => Promise<void> }) => {
			sheet = null;
			await update();
		};

	// Einladen: Personen suchen und ankreuzen
	let query = $state('');
	let picked = $state<number[]>([]);
	const matches = (name: string) => name.toLowerCase().includes(query.trim().toLowerCase());
	const noMatch = $derived(!!query.trim() && !data.invitable?.some((p) => matches(p.name)));

	const action: Record<Task['kind'], string> = {
		upload: 'Hochladen',
		vote: 'Bewerten',
		weekly: 'Wählen',
		feedback: 'Feedback'
	};
	const label: Record<Task['kind'], string> = $derived({
		upload: photoLabel(theme.rhythm),
		vote: 'Bewertung',
		weekly: 'Wochenfoto',
		feedback: 'Feedback-Runde'
	});

	const meta = $derived(
		[
			`${data.members.length} dabei`,
			data.phase.kind === 'ended'
				? 'beendet'
				: data.phase.kind === 'upcoming'
					? `startet ${formatShortDay(theme.startDate)}`
					: theme.endDate
						? `läuft bis ${formatShortDay(theme.endDate)}`
						: theme.rhythm === 'daily'
							? 'wiederkehrend'
							: rhythmLabel(theme.rhythm),
			theme.restricted ? 'nur für Ausgewählte' : null,
			theme.weeklyVoteDay ? `Wochenfoto am ${WEEKDAYS[theme.weeklyVoteDay - 1]}` : null
		].filter(Boolean)
	);

	/** Schnellzugriffe unter den Aufgaben */
	const chips = $derived(
		[
			data.isMine && data.tasks.some((t) => t.kind === 'weekly')
				? { href: `/themen/${theme.id}/wochenfoto`, text: 'Wochenfoto', dot: false }
				: null,
			data.isMine && data.tasks.some((t) => t.kind === 'feedback')
				? {
						href: `/themen/${theme.id}/feedback`,
						text: 'Feedback-Runde',
						dot: data.tasks.some((t) => t.kind === 'feedback' && !t.done)
					}
				: null,
			data.chat
				? { href: `/chat/${data.chat.id}`, text: 'Gruppenchat', dot: data.chat.unread > 0 }
				: null
		].filter((c) => c !== null)
	);
</script>

<svelte:head><title>{theme.title} · Fotocomp</title></svelte:head>

<!-- Titelbild mit Titel, Beschreibung und Eckdaten -->
<div class="hero" class:nocover={!data.cover}>
	{#if data.cover}
		<img src={photoSrc(data.cover, 1200)} alt="" />
	{/if}
	<span class="shade" aria-hidden="true"></span>
	<header class="bar">
		<a class="back" href={back.href} onclick={(e) => goBack(e, back)}>
			<ChevronLeft size={22} />
			{back.label}
		</a>
		<!-- Nur wer das Thema verwalten darf -->
		{#if data.canManage && !ended}
			<button class="round" onclick={() => (sheet = 'manage')} aria-label="Thema verwalten">
				<Ellipsis size={22} />
			</button>
		{/if}
	</header>
	<div class="hero-text">
		<h1>{theme.title}</h1>
		{#if theme.description}<p class="desc">{theme.description}</p>{/if}
		<p class="meta">{meta.join(' · ')}</p>
		{#if data.isMine && !ended}
			<button class="dabei" onclick={() => (sheet = 'leave')}>
				<Check size={15} strokeWidth={2.6} /> Du bist dabei <ChevronDown size={15} />
			</button>
		{/if}
	</div>
</div>

<div class="page thema">
	<!-- Am Computer: links Aufgaben und Links, rechts das Siegertreppchen -->
	<div class="top" class:split={!!data.gallery.highlight}>
		<div class="col">
			<!-- Mitmachen bzw. Aufgaben -->
			{#if form?.left && !data.isMine}
				<p class="tile muted">Du hast das Thema verlassen. Deine Fotos bleiben erhalten.</p>
			{/if}
			{#if ended}
				<p class="tile muted">Dieses Thema ist beendet. Die Fotos bleiben hier zu sehen.</p>
			{:else if !data.canJoin}
				<p class="tile muted">Nur für ausgewählte Personen. Du siehst es hier als Admin.</p>
			{:else if !data.isMine}
				<form method="POST" action="?/join" class="tile join" use:enhance>
					<span>
						<strong>Mach mit!</strong>
						<span class="muted small">
							{data.phase.kind === 'upcoming'
								? `Das Thema startet am ${formatDay(theme.startDate)}.`
								: theme.rhythm === 'daily'
									? 'Jeden Tag ein Foto zum Thema, am Abend wird bewertet.'
									: `${rhythmLabel(theme.rhythm)} zum Thema, am Ende wird bewertet.`}
						</span>
					</span>
					<button class="go">Mitmachen</button>
				</form>
			{:else if data.tasks.length}
				<section class="tile tasks">
					{#each data.tasks as task (task.kind)}
						<div class="task" class:finished={task.done}>
							<p class="task-head">
								<span>{label[task.kind]}</span>
								<span class="muted">{task.detail}</span>
							</p>
							<div class="task-row">
								{#if task.kind === 'upload' && data.who}
									<span class="who">
										<span class="faces" aria-hidden="true">
											{#each data.who.done.slice(0, 4) as person (person.id)}
												<Avatar name={person.name} id={person.id} size={28} />
											{/each}
											{#each { length: Math.max(0, Math.min(4, data.who.total - 1) - data.who.done.length) }, i (i)}
												<span class="empty-face"></span>
											{/each}
										</span>
										<span class="muted small">
											{data.who.done.length + (data.who.mine ? 1 : 0)} von {data.who.total}{data.who
												.mine
												? ''
												: ' · du fehlst'}
										</span>
									</span>
								{:else}
									<span class="muted small">{task.title}</span>
								{/if}
								{#if task.done}
									<a class="go done" href={task.href} aria-label={task.title}>
										<Check size={18} strokeWidth={2.4} />
									</a>
								{:else}
									<a class="go" href={task.href}>
										{#if task.kind === 'upload'}<Upload size={16} strokeWidth={2.2} />{/if}
										{action[task.kind]}
									</a>
								{/if}
							</div>
						</div>
					{/each}
				</section>
			{:else if data.phase.kind === 'upcoming'}
				<p class="tile muted">Das Thema startet am {formatDay(theme.startDate)}. Du bist dabei!</p>
			{/if}

			<nav class="chips" aria-label="Mehr zum Thema">
				{#each chips as chip (chip.href)}
					<a href={chip.href}>
						{chip.text}{#if chip.dot}<span class="dot"></span>{/if}
					</a>
				{/each}
				{#if data.invitable}
					<button type="button" onclick={() => (sheet = 'invite')}>
						<UserPlus size={16} /> Einladen
					</button>
				{/if}
			</nav>
			{#if form?.invited}
				<p class="muted small note">
					{form.invited === 1 ? 'Eine Person ist' : `${form.invited} Personen sind`} eingeladen.
				</p>
			{/if}

			<!-- Was früher auf der Details-Seite stand: zum Aufklappen.
			     Wer noch nicht mitmacht, sieht es gleich offen. -->
			<details class="tile about" open={!data.isMine}>
				<summary>Über dieses Thema <ChevronDown size={18} /></summary>
				<div class="about-body">
					<section>
						<h3>Ablauf</h3>
						<ul class="facts muted">
							{#each themeSummary(theme) as line (line)}<li>{line}</li>{/each}
							<li>
								{theme.rhythm === 'monthly'
									? 'Am letzten Tag des Monats:'
									: theme.rhythm === 'weekly'
										? 'Jeden Sonntag:'
										: 'Jeden Tag:'} Upload bis 20:00 Uhr, Bewertung
								{theme.rhythm === 'monthly' ? 'drei Tage lang' : 'bis 05:00 Uhr'}, dann das
								Resultat.
							</li>
						</ul>
					</section>
					<section>
						<h3>Teilnehmende ({data.members.length})</h3>
						{#if data.members.length}
							<ul class="members">
								{#each data.members as m (m.id)}
									<li>
										<a href="/person/{m.id}">
											<Avatar name={m.name} id={m.id} size={24} />
											{m.name}
										</a>
									</li>
								{/each}
							</ul>
						{:else}
							<p class="muted">Noch niemand.</p>
						{/if}
					</section>
					{#if !ended}
						<section>
							<h3>Feedback-Runde</h3>
							<p class="muted">
								{#if data.round}
									{data.roundActive ? 'Läuft bis' : 'Nächste Runde:'}
									{when(data.roundActive ? data.round.endsAt : data.round.startsAt)}
									{#if data.isMine}· <a href="/themen/{theme.id}/feedback"><u>Zur Runde</u></a>{/if}
								{:else}
									Keine Runde geplant.
								{/if}
							</p>
						</section>
					{/if}
				</div>
			</details>
		</div>

		<!-- Das Neueste zuerst: Siegertreppchen -->
		{#if data.gallery.highlight}
			{@const h = data.gallery.highlight}
			<div class="col">
				<p class="section">
					<span>{h.title}</span>
					<span class="muted small">{h.subtitle}</span>
				</p>
				<section class="tile podium">
					<Podium photos={h.photos} />
				</section>
			</div>
		{/if}
	</div>

	{#if data.gallery.days.length}
		<p class="section">
			<span>Alle Fotos</span>
		</p>
		<ThemeGallery days={data.gallery.days} />
	{:else if data.phase.kind !== 'upcoming' && !data.gallery.highlight}
		<p class="muted">
			Noch keine enthüllten Fotos. Die ersten erscheinen nach der ersten Bewertung.
		</p>
	{/if}
</div>

<BottomSheet open={sheet === 'leave'} onclose={close} title="Du bist dabei">
	<p class="muted">
		Du machst bei «{theme.title}» mit. Wenn du das Thema verlässt, bekommst du keine Aufgaben und
		Erinnerungen mehr. Deine Fotos bleiben erhalten.
	</p>
	<div class="buttons">
		<form method="POST" action="?/leave" use:enhance={closeAfter}>
			<button class="btn danger block">Thema verlassen</button>
		</form>
		<button class="btn ghost block" onclick={close}>Abbrechen</button>
	</div>
</BottomSheet>

{#if data.invitable}
	<BottomSheet open={sheet === 'invite'} onclose={close} title="Zu «{theme.title}» einladen" fill>
		{#if data.invitable.length}
			<label class="search">
				<Search size={18} />
				<input
					type="search"
					placeholder="Person suchen"
					bind:value={query}
					aria-label="Person suchen"
				/>
			</label>
			<form
				method="POST"
				action="?/invite"
				class="invite"
				use:enhance={() =>
					async ({ result, update }) => {
						if (result.type === 'success') {
							picked = [];
							query = '';
							sheet = null;
						}
						await update({ reset: false });
					}}
			>
				<ul class="people">
					{#each data.invitable as person (person.id)}
						<li hidden={!matches(person.name)}>
							<label class="check">
								<input type="checkbox" name="people" value={person.id} bind:group={picked} />
								<Avatar name={person.name} id={person.id} size={28} />
								{person.name}
							</label>
						</li>
					{/each}
				</ul>
				{#if noMatch}<p class="muted small">Niemand passt zu «{query}».</p>{/if}
				{#if form?.inviteError}<p class="error">{form.inviteError}</p>{/if}
				<button class="btn accent block" disabled={!picked.length}>
					{picked.length === 0
						? 'Personen ankreuzen'
						: picked.length === 1
							? '1 Person einladen'
							: `${picked.length} Personen einladen`}
				</button>
			</form>
		{:else}
			<p class="muted">Alle sind schon eingeladen.</p>
		{/if}
	</BottomSheet>
{/if}

{#if data.canManage && !ended}
	<BottomSheet open={sheet === 'manage'} onclose={close} title="Thema verwalten">
		<div class="menu">
			<a href="/themen/{theme.id}/bearbeiten"><Pencil size={18} /> Thema bearbeiten</a>
			{#if data.round && data.roundActive}
				<form method="POST" action="?/endRound" use:enhance={closeAfter}>
					<input type="hidden" name="roundId" value={data.round.id} />
					<button><MessageCircle size={18} /> Feedback-Runde beenden</button>
				</form>
			{:else}
				<form method="POST" action="?/startRound" class="start" use:enhance={closeAfter}>
					<span><MessageCircle size={18} /> Feedback-Runde starten</span>
					<span class="start-row">
						<select name="hours" aria-label="Dauer">
							<option value="24">24 Stunden</option>
							<option value="48">2 Tage</option>
							<option value="72">3 Tage</option>
							<option value="168">1 Woche</option>
						</select>
						<button class="btn small">Starten</button>
					</span>
				</form>
			{/if}
			<form
				method="POST"
				action="?/end"
				use:enhance={({ cancel }) => {
					if (!confirm('Thema jetzt für alle beenden?')) cancel();
				}}
			>
				<button class="danger-text"><CircleStop size={18} /> Thema beenden</button>
			</form>
		</div>
	</BottomSheet>
{/if}

<style>
	/* ---------------------------------------------------------- Titelbild */
	.hero {
		position: relative;
		height: calc(380px + var(--safe-top));
		max-width: 600px;
		margin: 0 auto;
		overflow: hidden;
		background: var(--surface);
	}

	.hero.nocover {
		height: calc(240px + var(--safe-top));
	}

	.hero img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.shade {
		position: absolute;
		inset: 0;
		background: linear-gradient(
			180deg,
			rgb(0 0 0 / 0.3) 0,
			rgb(0 0 0 / 0) calc(var(--safe-top) + 72px),
			rgb(0 0 0 / 0.1) 50%,
			var(--bg) 100%
		);
	}

	.bar {
		position: absolute;
		top: var(--safe-top);
		left: 0;
		right: 0;
		display: flex;
		align-items: center;
		justify-content: space-between;
		height: var(--nav-h);
		padding: 0 8px;
		color: #fff;
		text-shadow: 0 1px 8px rgb(0 0 0 / 0.45);
	}

	.nocover .bar {
		color: var(--text);
	}

	.back {
		display: inline-flex;
		align-items: center;
		gap: 2px;
		padding: 8px 6px;
		font-size: 16px;
		font-weight: 700;
	}

	.round {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		padding: 0;
		border: 0;
		background: none;
		color: inherit;
		cursor: pointer;
	}

	/* Eigener Stand: tippen öffnet «Thema verlassen» */
	.dabei {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		align-self: flex-start;
		margin-top: 4px;
		padding: 6px 10px 6px 12px;
		border: 1px solid var(--tabbar-edge);
		border-radius: 999px;
		background: var(--tabbar-bg);
		backdrop-filter: blur(20px);
		-webkit-backdrop-filter: blur(20px);
		color: var(--text);
		font: inherit;
		font-size: 13px;
		font-weight: 700;
		cursor: pointer;
	}

	.dabei :global(svg:first-child) {
		color: var(--ok);
	}

	.hero-text {
		position: absolute;
		left: 20px;
		right: 20px;
		bottom: 16px;
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.hero-text h1 {
		font-size: 32px;
		line-height: 1.05;
		letter-spacing: -0.03em;
	}

	.desc {
		font-size: 15px;
		line-height: 1.45;
		color: color-mix(in srgb, var(--text) 85%, transparent);
	}

	.meta {
		font-size: 13px;
		color: var(--muted);
	}

	@media (min-width: 721px) {
		.hero {
			margin-top: 24px;
			border-radius: var(--radius);
		}

		.bar {
			top: 8px;
		}
	}

	/* ---------------------------------------------------------- Inhalt */
	.thema {
		display: flex;
		flex-direction: column;
		gap: 12px;
		min-width: 0;
		padding-top: 8px;
	}

	.tile {
		border-radius: var(--radius);
		background: var(--surface);
		padding: 14px;
	}

	.join {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
	}

	.join > span {
		display: grid;
		gap: 2px;
	}

	.tasks {
		display: flex;
		flex-direction: column;
	}

	.task + .task {
		margin-top: 12px;
		padding-top: 12px;
		border-top: 1px solid var(--line);
	}

	.task-head {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 12px;
		margin-bottom: 10px;
		font-size: 15px;
		font-weight: 600;
	}

	.task-head .muted {
		font-size: 14px;
		font-weight: 400;
	}

	.finished .task-head > span:first-child {
		color: var(--muted);
	}

	.task-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
	}

	.who {
		display: flex;
		align-items: center;
		gap: 8px;
		min-width: 0;
	}

	.faces {
		display: flex;
		padding-left: 8px;
	}

	.faces > :global(*) {
		margin-left: -8px;
		box-shadow: 0 0 0 2px var(--surface);
	}

	.empty-face {
		width: 28px;
		height: 28px;
		border-radius: 50%;
		border: 2px dashed color-mix(in srgb, var(--muted) 45%, transparent);
		background: var(--surface);
	}

	.go {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		flex: none;
		padding: 10px 14px;
		border: 0;
		border-radius: var(--radius-sm);
		background: var(--accent);
		color: var(--accent-text);
		font: inherit;
		font-size: 14px;
		font-weight: 700;
		cursor: pointer;
	}

	.go.done {
		padding: 9px;
		background: color-mix(in srgb, var(--ok) 14%, transparent);
		color: var(--ok);
	}

	.chips {
		display: flex;
		gap: 8px;
		overflow-x: auto;
		scrollbar-width: none;
		margin: 0 calc(-1 * var(--gutter));
		padding: 0 var(--gutter);
	}

	.chips a,
	.chips button {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		flex: none;
		padding: 9px 14px;
		border-radius: 999px;
		background: var(--surface);
		font-size: 14px;
		font-weight: 700;
	}

	.chips button {
		border: 0;
		color: inherit;
		font: inherit;
		font-size: 14px;
		font-weight: 700;
		cursor: pointer;
	}

	.note {
		padding: 0 4px;
	}

	/* ---------------------------------------------------------- Über dieses Thema */
	.about {
		padding: 0;
	}

	.about summary {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 14px;
		font-size: 15px;
		font-weight: 700;
		cursor: pointer;
		list-style: none;
	}

	.about summary::-webkit-details-marker {
		display: none;
	}

	.about summary :global(svg) {
		color: var(--muted);
		transition: transform 0.15s;
	}

	.about[open] summary :global(svg) {
		transform: rotate(180deg);
	}

	.about-body {
		display: grid;
		gap: 18px;
		padding: 0 14px 16px;
		font-size: 14px;
	}

	.about-body section {
		display: grid;
		gap: 6px;
	}

	.about-body h3 {
		font-size: 14px;
		font-weight: 700;
	}

	.about-body p {
		margin: 0;
	}

	.facts {
		display: grid;
		gap: 4px;
		margin: 0;
		padding-left: 18px;
	}

	.members {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.members a {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 3px 10px 3px 3px;
		border-radius: 999px;
		background: var(--surface-2);
	}

	/* ---------------------------------------------------------- Fenster von unten */
	.buttons {
		display: grid;
		gap: 6px;
	}

	.buttons .btn {
		min-height: 48px;
	}

	.search {
		display: flex;
		flex-direction: row;
		flex: none;
		align-items: center;
		gap: 8px;
		height: 44px;
		padding: 0 12px;
		border-radius: var(--radius-sm);
		background: var(--surface-2);
		color: var(--muted);
	}

	.search input {
		flex: 1;
		min-width: 0;
		padding: 0;
		border: 0;
		background: none;
		outline: none;
		color: var(--text);
	}

	/* Suchfeld oben fest, nur die Namen scrollen, Knopf unten fest */
	.invite {
		display: flex;
		flex-direction: column;
		flex: 1;
		min-height: 0;
		gap: 12px;
	}

	.people {
		display: grid;
		align-content: start;
		gap: 2px;
		flex: 1;
		min-height: 0;
		margin: 0;
		padding: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		list-style: none;
	}

	.invite > :not(.people) {
		flex: none;
	}

	.people label {
		padding: 8px 4px;
	}

	.people li[hidden] {
		display: none;
	}

	.menu {
		display: grid;
	}

	.menu > a,
	.menu button:not(.btn),
	.start > span:first-child {
		display: flex;
		align-items: center;
		gap: 12px;
		width: 100%;
		padding: 14px 4px;
		border: 0;
		background: none;
		color: var(--text);
		font: inherit;
		font-size: 16px;
		font-weight: 600;
		text-align: left;
		cursor: pointer;
	}

	.menu > * + * {
		border-top: 1px solid var(--line);
	}

	.start {
		padding-bottom: 14px;
	}

	.start > span:first-child {
		cursor: default;
		padding-bottom: 8px;
	}

	.start-row {
		display: flex;
		gap: 8px;
		padding-left: 34px;
	}

	.start-row select {
		width: auto;
	}

	.menu .danger-text {
		color: var(--danger);
	}

	.dot {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: var(--accent);
	}

	.section {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 12px;
		padding: 12px 4px 0;
		font-size: 20px;
		font-weight: 800;
		letter-spacing: -0.02em;
	}

	.section .muted {
		font-weight: 400;
		letter-spacing: 0;
	}

	.podium {
		display: grid;
		justify-items: center;
	}

	.top,
	.col {
		display: flex;
		flex-direction: column;
		gap: 12px;
		min-width: 0;
	}

	/* Computer: Titelbild über die ganze Breite, oben zwei Spalten */
	@media (min-width: 721px) {
		.hero {
			max-width: calc(var(--page) - 2 * var(--gutter));
		}

		.top.split {
			display: grid;
			grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
			align-items: start;
			gap: 24px;
		}

		.top:not(.split) {
			max-width: 640px;
		}

		/* Treppchen-Titel auf der Höhe der Aufgaben */
		.top.split .col:last-child > .section:first-child {
			padding-top: 0;
		}
	}
</style>
