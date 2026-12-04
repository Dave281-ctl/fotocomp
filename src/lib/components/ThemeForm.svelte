<script lang="ts">
	import Avatar from './Avatar.svelte';
	import { REMINDER_DAYS_BEFORE, WEEKDAYS, type Rhythm } from '../schedule.ts';

	interface Values {
		title: string;
		description: string;
		startDate: string;
		endDate: string | null;
		rhythm: Rhythm;
		weeklyVoteDay: number | null;
		feedbackDay: number | null;
		feedbackTime: string | null;
		feedbackHours: number;
	}

	let {
		values,
		error,
		submitLabel,
		rhythmLocked = false,
		people = null,
		access = { restricted: false, people: [], membersCanInvite: false },
		selfId = null
	}: {
		values: Values;
		error?: string;
		submitLabel: string;
		rhythmLocked?: boolean;
		/** Personen zum Ankreuzen (für Ersteller und Admins) */
		people?: { id: number; name: string }[] | null;
		access?: { restricted: boolean; people: number[]; membersCanInvite: boolean };
		/** Wer das Thema erstellt (hat), ist immer dabei */
		selfId?: number | null;
	} = $props();

	// svelte-ignore state_referenced_locally
	let participants = $state(access.restricted ? 'some' : 'all');
	// svelte-ignore state_referenced_locally
	let picked = $state(access.people.map(String));

	const hints: Record<Rhythm, string> = {
		daily: 'Jeden Tag ein Foto, jeden Morgen eine Erinnerung.',
		weekly: `Ein Foto pro Woche (Montag bis Sonntag, 20:00 Uhr). Erinnerung ${REMINDER_DAYS_BEFORE.weekly} Tag vorher.`,
		monthly: `Ein Foto pro Monat, bis am letzten Tag um 20:00 Uhr. Erinnerung ${REMINDER_DAYS_BEFORE.monthly} Tage vorher.`
	};

	// svelte-ignore state_referenced_locally
	let rhythm = $state<Rhythm>(values.rhythm);

	// svelte-ignore state_referenced_locally
	let mode = $state(values.endDate ? 'fixed' : 'recurring');
	// svelte-ignore state_referenced_locally
	let feedbackDay = $state(values.feedbackDay ? String(values.feedbackDay) : '');
</script>

<form method="POST" class="stack" style="--gap: 22px">
	<label>
		Thema
		<input type="text" name="title" value={values.title} placeholder="z.B. Holz" required />
	</label>
	<label>
		Beschreibung
		<textarea
			name="description"
			rows="3"
			placeholder="z.B. Stelle Holz in verschiedensten Formen im Herbst dar."
			>{values.description}</textarea
		>
	</label>

	<label>
		Rhythmus
		<select name="rhythm" bind:value={rhythm} disabled={rhythmLocked}>
			<option value="daily">Täglich</option>
			<option value="weekly">Wöchentlich</option>
			<option value="monthly">Monatlich</option>
		</select>
		<span class="small">
			{hints[rhythm]}
			{#if rhythmLocked}Nicht mehr änderbar, weil schon Fotos hochgeladen sind.{/if}
		</span>
	</label>

	<div class="grid">
		<label>
			Start
			<input type="date" name="startDate" value={values.startDate} required />
		</label>
		<label>
			Dauer
			<select name="mode" bind:value={mode}>
				<option value="fixed">Bis Enddatum</option>
				<option value="recurring">Ohne Ende</option>
			</select>
		</label>
		{#if mode === 'fixed'}
			<label>
				Ende (letzter Upload-Tag)
				<input type="date" name="endDate" value={values.endDate ?? ''} required />
			</label>
		{/if}
	</div>

	{#if rhythm === 'daily'}
		<label>
			Wochenbewertung
			<select name="weeklyVoteDay">
				<option value="">Keine</option>
				{#each WEEKDAYS as day, i (day)}
					<option value={i + 1} selected={values.weeklyVoteDay === i + 1}>Jeden {day}</option>
				{/each}
			</select>
		</label>
	{/if}

	{#if rhythm !== 'monthly'}
		<div class="grid">
			<label>
				Automatische Feedback-Runde
				<select name="feedbackDay" bind:value={feedbackDay}>
					<option value="">Keine</option>
					{#each WEEKDAYS as day, i (day)}
						<option value={String(i + 1)}>Jeden {day}</option>
					{/each}
				</select>
			</label>
			{#if feedbackDay}
				<label>
					Beginn
					<input type="time" name="feedbackTime" value={values.feedbackTime ?? '19:00'} required />
				</label>
				<label>
					Dauer (Stunden)
					<input
						type="number"
						name="feedbackHours"
						min="1"
						max="168"
						value={values.feedbackHours}
					/>
				</label>
			{/if}
		</div>
	{/if}

	{#if people}
		<fieldset class="people">
			<legend>Wer darf mitmachen?</legend>
			<div class="choice">
				<label class:on={participants === 'all'}>
					<input type="radio" name="participants" value="all" bind:group={participants} />
					Alle
				</label>
				<label class:on={participants === 'some'}>
					<input type="radio" name="participants" value="some" bind:group={participants} />
					Einzelne
				</label>
			</div>
			<span class="small">
				{participants === 'all'
					? 'Alle sehen das Thema und können mitmachen.'
					: 'Nur die angekreuzten Personen sehen das Thema. Sie bekommen eine Einladung.'}
			</span>
			{#if participants === 'some'}
				<ul>
					{#each people as person (person.id)}
						<li>
							<label>
								<Avatar name={person.name} id={person.id} size={32} />
								<span>{person.name}</span>
								{#if person.id === selfId}
									<input type="hidden" name="people" value={person.id} />
									<span class="small">immer dabei</span>
									<input type="checkbox" checked disabled />
								{:else}
									<input
										type="checkbox"
										name="people"
										value={String(person.id)}
										bind:group={picked}
									/>
								{/if}
							</label>
						</li>
					{/each}
				</ul>
				<label class="check">
					<input type="checkbox" name="membersCanInvite" checked={access.membersCanInvite} />
					<span>
						Eingeladene dürfen weitere Personen einladen
						<span class="small">Nur hinzufügen. Entfernen kann, wer das Thema erstellt hat.</span>
					</span>
				</label>
			{/if}
		</fieldset>
	{/if}

	{#if error}<p class="error">{error}</p>{/if}
	<div class="row">
		<button class="btn accent">{submitLabel}</button>
		<a class="btn ghost" href="/themen">Abbrechen</a>
	</div>
</form>

<style>
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
		gap: 16px;
	}

	/* Spalten dürfen nicht breiter werden als vorgesehen, sonst überlappen die Felder. */
	.grid > label {
		min-width: 0;
	}

	.people {
		display: grid;
		gap: 10px;
		min-width: 0;
		margin: 0;
		padding: 0;
		border: 0;
		font-size: 14px;
		color: var(--muted);
	}

	.people legend {
		margin-bottom: 6px;
		padding: 0;
	}

	.choice {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 4px;
		padding: 4px;
		border-radius: var(--radius-sm);
		background: var(--surface-2);
	}

	.choice label {
		align-items: center;
		padding: 10px;
		border-radius: calc(var(--radius-sm) - 4px);
		font-size: 16px;
		cursor: pointer;
	}

	.choice label.on {
		background: var(--bg);
		color: var(--text);
	}

	.choice label:has(input:focus-visible) {
		outline: 2px solid var(--accent);
	}

	.choice input {
		position: absolute;
		opacity: 0;
	}

	.people ul {
		margin: 0;
		padding: 0 14px;
		list-style: none;
		border-radius: var(--radius-sm);
		background: var(--surface-2);
	}

	.people li + li {
		border-top: 1px solid var(--line);
	}

	.people li label {
		flex-direction: row;
		align-items: center;
		gap: 12px;
		min-height: 52px;
		font-size: 16px;
		color: var(--text);
		cursor: pointer;
	}

	.people li label > span:first-of-type {
		min-width: 0;
	}

	.people li input[type='checkbox'] {
		width: 22px;
		height: 22px;
		margin: 0 0 0 auto;
		accent-color: var(--accent);
	}

	.people li .small {
		margin-left: auto;
		color: var(--muted);
	}

	.people li .small + input[type='checkbox'] {
		margin-left: 0;
	}

	.people .check .small {
		display: block;
	}
</style>
