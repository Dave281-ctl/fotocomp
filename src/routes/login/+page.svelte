<script lang="ts">
	import { enhance } from '$app/forms';
	import AuthCard from '#lib/components/AuthCard.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let busy = $state(false);

	const submit = () => {
		busy = true;
		return async ({ update }: { update: () => Promise<void> }) => {
			await update();
			busy = false;
		};
	};
</script>

<svelte:head><title>Anmelden · Fotocomp</title></svelte:head>

{#if form?.sent}
	<AuthCard title="Schau in dein Postfach">
		<p class="muted">
			Falls <strong>{form.email}</strong> registriert ist, haben wir dir einen Login-Link geschickt. Du
			kannst auch den 6-stelligen Code aus der Mail hier eingeben.
		</p>
		<form method="POST" action="?/code" class="stack" use:enhance={submit}>
			<input type="hidden" name="email" value={form.email} />
			<label>
				Code
				<input
					type="text"
					name="code"
					inputmode="numeric"
					autocomplete="one-time-code"
					maxlength="7"
					placeholder="123456"
					required
				/>
			</label>
			{#if form.error}<p class="error">{form.error}</p>{/if}
			<button class="btn primary block" disabled={busy}>Anmelden</button>
		</form>
		<div class="notice stack" style="--gap: 10px">
			<p><strong>Keine Mail bekommen?</strong></p>
			<p class="muted small">
				Schau auch im Spam-Ordner nach. Bist du zum ersten Mal hier, musst du dich zuerst einmal
				registrieren – vorher können wir dir keinen Login-Link schicken.
			</p>
			{#if data.registrationOpen}
				<a class="btn small" href="/registrieren">Jetzt registrieren</a>
			{:else}
				<p class="muted small">
					Zum Registrieren brauchst du eine Einladung: Öffne den Link aus der Einladung, die du per
					Mail oder Nachricht bekommen hast.
				</p>
			{/if}
		</div>
		<a class="muted small" href="/login">Andere Adresse verwenden</a>
	</AuthCard>
{:else}
	<AuthCard title="Willkommen">
		<section class="card stack" style="--gap: 14px">
			<h2>Zum ersten Mal hier?</h2>
			{#if data.registrationOpen}
				<p class="muted">
					Registriere dich zuerst einmal – danach kannst du dich jederzeit anmelden.
				</p>
				<a class="btn primary block" href="/registrieren">Registrieren</a>
			{:else}
				<p class="muted">
					Fotocomp ist ein privater Kreis. Du brauchst eine Einladung von jemandem, der schon dabei
					ist. <strong>Öffne den Link aus der Einladung</strong> (per Mail oder Nachricht) – dort registrierst
					du dich.
				</p>
			{/if}
		</section>
		<section class="stack" style="--gap: 14px">
			<h2>Schon registriert?</h2>
			<p class="muted">Kein Passwort nötig: Wir schicken dir einen Login-Link per Mail.</p>
			<form method="POST" action="?/send" class="stack" use:enhance={submit}>
				<label>
					E-Mail
					<input
						type="email"
						name="email"
						value={form?.email ?? ''}
						autocomplete="email"
						required
					/>
				</label>
				{#if form?.error}<p class="error">{form.error}</p>{/if}
				<button class="btn block" disabled={busy}>Login-Link senden</button>
			</form>
		</section>
	</AuthCard>
{/if}
