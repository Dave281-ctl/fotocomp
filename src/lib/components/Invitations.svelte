<script lang="ts">
	import { goto, invalidate, invalidateAll } from '$app/navigation';
	import type { ThemeInvitation } from '../types.ts';

	/** Einladungen zu Themen «nur für Einzelne»: Fenster beim Öffnen der App, eine nach der anderen. */
	let { invitations }: { invitations: ThemeInvitation[] } = $props();

	let dialog = $state<HTMLDialogElement>();
	let busy = $state(false);
	let error = $state('');
	const current = $derived(invitations[0]);

	$effect(() => {
		if (current && dialog && !dialog.open) dialog.showModal();
	});

	async function answer(accept: boolean) {
		const { themeId } = current;
		busy = true;
		error = '';
		try {
			const res = await fetch('/api/einladung', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ themeId, accept })
			});
			if (!res.ok) throw new Error();
			await invalidateAll();
			if (accept && !invitations.length) await goto(`/themen/${themeId}`);
		} catch {
			error = 'Das hat nicht geklappt. Bitte versuche es nochmals.';
		} finally {
			busy = false;
		}
	}
</script>

<!-- App wieder geöffnet (z.B. vom Homescreen): nach neuen Einladungen sehen -->
<svelte:document
	onvisibilitychange={() => {
		if (document.visibilityState === 'visible') void invalidate('app:todos');
	}}
/>

{#if current}
	<!-- Bewusst beantworten: Escape schliesst das Fenster nicht -->
	<dialog
		tabindex="-1"
		autofocus
		bind:this={dialog}
		aria-labelledby="einladung"
		oncancel={(e) => e.preventDefault()}
		onclose={() => current && dialog?.showModal()}
	>
		<p class="from">{current.by ? `${current.by} lädt dich ein` : 'Du bist eingeladen'}</p>
		<h2 id="einladung">{current.title}</h2>
		<p class="rhythm">{current.summary}</p>
		{#if error}<p class="error">{error}</p>{/if}
		<div class="buttons">
			<button class="btn accent" disabled={busy} onclick={() => answer(true)}>Annehmen</button>
			<button class="decline" disabled={busy} onclick={() => answer(false)}>Ablehnen</button>
		</div>
	</dialog>
{/if}

<style>
	dialog {
		box-sizing: border-box;
		width: min(340px, calc(100vw - 48px));
		max-height: calc(100dvh - 80px);
		margin: auto;
		padding: 32px 24px 16px;
		overflow-y: auto;
		border: 0;
		border-radius: var(--radius);
		background: var(--surface);
		color: var(--text);
		text-align: center;
	}

	/* Beim Öffnen liegt der Fokus auf dem Fenster, nicht auf einem Knopf */
	dialog:focus {
		outline: none;
	}

	dialog::backdrop {
		background: rgb(0 0 0 / 0.6);
	}

	p {
		margin: 0;
	}

	.from,
	.rhythm {
		font-size: 15px;
		color: var(--muted);
	}

	h2 {
		margin: 8px 0;
		font-size: 28px;
		line-height: 1.15;
		overflow-wrap: anywhere;
	}

	.error {
		margin-top: 12px;
	}

	.buttons {
		display: grid;
		gap: 4px;
		margin-top: 28px;
	}

	.buttons .btn {
		justify-content: center;
		width: 100%;
		min-height: 50px;
		font-size: 16px;
	}

	.decline {
		min-height: 44px;
		border: 0;
		background: none;
		font: inherit;
		color: var(--muted);
		cursor: pointer;
	}
</style>
