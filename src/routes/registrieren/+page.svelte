<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import AuthCard from '#lib/components/AuthCard.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let busy = $state(false);
</script>

<svelte:head><title>Registrieren · Fotocomp</title></svelte:head>

{#if form?.sent}
	<AuthCard title="Fast geschafft">
		<p class="muted">
			Wir haben dir eine Mail an <strong>{form.email}</strong> geschickt. Klicke auf den Link oder gib
			den Code ein.
		</p>
		<form method="POST" action="/login?/code" class="stack">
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
			<button class="btn primary block">Bestätigen</button>
		</form>
	</AuthCard>
{:else if data.view === 'angemeldet'}
	<AuthCard title="Einladung für eine neue Person">
		<p class="muted">
			Du bist auf diesem Gerät als <strong>{data.user?.name}</strong> angemeldet. Diese Einladung ist
			für jemanden, der noch nicht dabei ist.
		</p>
		<p class="muted">
			Ist das Gerät nicht deins oder möchtest du die Einladung für jemand anderen öffnen? Dann melde
			dich zuerst ab.
		</p>
		<form method="POST" action="/abmelden" class="stack" style="--gap: 12px">
			<input type="hidden" name="weiter" value={page.url.pathname + page.url.search} />
			<button class="btn primary block">Abmelden und registrieren</button>
			<a class="btn block" href="/">Angemeldet bleiben</a>
		</form>
	</AuthCard>
{:else if data.view === 'ungueltig'}
	<AuthCard title="Einladung nicht mehr gültig">
		<p class="muted">
			Diese Einladung ist abgelaufen, wurde schon benutzt oder zurückgezogen. Jede Einladung gilt 14
			Tage und nur für eine Person.
		</p>
		<div class="notice">
			<strong>Schon registriert?</strong> Dann brauchst du die Einladung nicht mehr – melde dich einfach
			an.
		</div>
		<a class="btn primary block" href="/login">Anmelden</a>
		{#if data.open}
			<a class="btn block" href="/registrieren">Ohne Einladung registrieren</a>
		{:else}
			<p class="muted small">
				Noch nicht dabei? Bitte die Person, die dich eingeladen hat, um eine neue Einladung.
			</p>
		{/if}
	</AuthCard>
{:else if data.view === 'geschlossen'}
	<AuthCard title="Nur mit Einladung">
		<p class="muted">
			Fotocomp ist ein privater Kreis. Um mitzumachen, brauchst du eine Einladung von jemandem, der
			schon dabei ist. Öffne dann den Link aus der Einladung.
		</p>
		<a class="btn block" href="/login">Schon dabei? Anmelden</a>
	</AuthCard>
{:else}
	<AuthCard title="Mitmachen">
		{#if data.inviterName}
			<p class="muted"><strong>{data.inviterName}</strong> lädt dich persönlich zu Fotocomp ein.</p>
		{/if}
		<p class="muted">
			Ein Thema, jeden Tag ein Foto. Am Abend wird gegenseitig bewertet, am Morgen gibt es das
			Resultat.
		</p>
		<form
			method="POST"
			class="stack"
			use:enhance={() => {
				busy = true;
				return async ({ update }) => {
					await update();
					busy = false;
				};
			}}
		>
			<input type="hidden" name="einladung" value={data.inviteToken ?? ''} />
			<label>
				Name
				<input
					type="text"
					name="name"
					value={form?.name ?? ''}
					autocomplete="given-name"
					required
				/>
			</label>
			<label>
				E-Mail
				<input
					type="email"
					name="email"
					value={form?.email ?? data.inviteEmail ?? ''}
					autocomplete="email"
					required
				/>
			</label>
			{#if form?.error}<p class="error">{form.error}</p>{/if}
			<button class="btn primary block" disabled={busy}>Registrieren</button>
			<p class="muted small">Kein Passwort nötig: Wir schicken dir einen Link per Mail.</p>
		</form>
		<p class="muted small">Schon dabei? <a href="/login"><u>Anmelden</u></a></p>
	</AuthCard>
{/if}
