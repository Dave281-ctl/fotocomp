<script lang="ts">
	import '@fontsource-variable/inter';
	import '../app.css';
	import Nav from '#lib/components/Nav.svelte';
	import PullToRefresh from '#lib/components/PullToRefresh.svelte';
	import PushPrompt from '#lib/components/PushPrompt.svelte';
	import { onMount } from 'svelte';
	import { startLive } from '#lib/chat-live.svelte.ts';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	/** «Als Beispielperson ansehen» beenden. */
	async function backToMe() {
		await fetch('/api/beispiel', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ action: 'zurueck' })
		});
		location.href = '/admin/einstellungen#beispieldaten';
	}

	// Echtzeit für den Chat und den Zähler im Menü
	onMount(() => {
		if (data.user) startLive(data.chatUnread);
	});
</script>

<svelte:head>
	<title>Fotocomp</title>
</svelte:head>

<!-- Beta-Instanz: unübersehbar, damit niemand sie mit der echten Plattform verwechselt -->
{#if data.channel === 'beta'}
	<div class="beta-band" role="note">
		<strong>BETA</strong> · {data.version} · Testumgebung – nicht die echte Plattform
	</div>
{/if}

{#if data.viewingAs}
	<div class="view-as" role="note">
		<span>Du siehst Fotocomp als <strong>{data.viewingAs}</strong> (Beispiel)</span>
		<button onclick={backToMe}>Zurück zu mir</button>
	</div>
{/if}

{#if data.user}
	<Nav
		user={data.user}
		theme={data.theme}
		themesHref={data.themesHref}
		openTasks={data.openTasks}
	/>
	<PullToRefresh />
	{#if data.pushKey}<PushPrompt pushKey={data.pushKey} />{/if}
{/if}

<main class:with-nav={data.user}>
	{@render children()}
	<!-- Dezent: die Version, ein Klick führt zum Projekt auf GitHub -->
	<footer class="version">
		<a href={data.repoUrl} target="_blank" rel="noopener">Fotocomp {data.version}</a>
	</footer>
</main>

<style>
	.view-as {
		position: sticky;
		top: 0;
		z-index: 25;
		display: flex;
		justify-content: center;
		align-items: center;
		flex-wrap: wrap;
		gap: 4px 12px;
		padding: 6px var(--gutter);
		background: var(--ok);
		color: #fff;
		font-size: 13px;
	}

	.view-as button {
		padding: 3px 12px;
		border: 1px solid rgb(255 255 255 / 0.7);
		border-radius: 999px;
		background: none;
		color: inherit;
		font: inherit;
		font-weight: 600;
		cursor: pointer;
	}

	.beta-band {
		padding: 4px var(--gutter);
		background: repeating-linear-gradient(
			-45deg,
			var(--accent),
			var(--accent) 10px,
			color-mix(in srgb, var(--accent) 85%, #000) 10px,
			color-mix(in srgb, var(--accent) 85%, #000) 20px
		);
		color: var(--accent-text);
		font-size: 12px;
		text-align: center;
		letter-spacing: 0.02em;
	}

	.version {
		padding: 48px 0 20px;
		text-align: center;
		font-size: 11px;
		letter-spacing: 0.04em;
	}

	.version a {
		color: var(--muted);
		opacity: 0.6;
		text-decoration: none;
	}

	.version a:hover {
		opacity: 1;
	}

	@media (max-width: 720px) {
		main.with-nav {
			padding-bottom: calc(var(--nav-h) + env(safe-area-inset-bottom));
		}
	}
</style>
