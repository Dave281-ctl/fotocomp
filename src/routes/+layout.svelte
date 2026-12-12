<script lang="ts">
	import '@fontsource-variable/manrope';
	import '@fontsource-variable/inter';
	import '../app.css';
	import Invitations from '#lib/components/Invitations.svelte';
	import Nav from '#lib/components/Nav.svelte';
	import PortraitOnly from '#lib/components/PortraitOnly.svelte';
	import PullToRefresh from '#lib/components/PullToRefresh.svelte';
	import PushPrompt from '#lib/components/PushPrompt.svelte';
	import ReleaseNews from '#lib/components/ReleaseNews.svelte';
	import StatusBar from '#lib/components/StatusBar.svelte';
	import { onMount } from 'svelte';
	import { startLive } from '#lib/chat-live.svelte.ts';
	import { trackBack } from '#lib/back.svelte.ts';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	// Zurück-Knöpfe: merken, woher man auf jede Seite kam
	trackBack();

	// Echtzeit für den Chat und den Zähler im Menü
	onMount(() => {
		if (data.user) startLive(data.chatUnread);
	});
</script>

<svelte:head>
	<title>Fotocomp</title>
</svelte:head>

{#if data.user}
	<Nav user={data.user} openTasks={data.openTasks} viewingAs={data.viewingAs} />
	<StatusBar />
	<PullToRefresh />
	<Invitations invitations={data.invitations} />
	{#if data.pushKey}<PushPrompt pushKey={data.pushKey} />{/if}
	<!-- «Was ist neu»: erst, wenn keine Einladung offen ist (die kommt als Fenster) -->
	{#if data.releaseNews && !data.invitations.length}
		<ReleaseNews news={data.releaseNews} />
	{/if}
{/if}

<PortraitOnly />

<main class:with-nav={data.user}>
	{@render children()}
	<!-- Dezent: die Version, ein Klick führt zum Projekt auf GitHub. Auf der Beta hinterlegt. -->
	<footer class="version">
		<a
			href={data.repoUrl}
			target="_blank"
			rel="noopener"
			class:beta={data.channel === 'beta'}
			title={data.channel === 'beta' ? 'Beta-Instanz zum Testen' : undefined}
		>
			Fotocomp {data.version}{data.channel === 'beta' && !data.version.includes('beta')
				? ' · Beta'
				: ''}
		</a>
	</footer>
</main>

<style>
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

	/* Beta-Instanz: Version auffällig hinterlegt – gleiche Grösse, kein zusätzlicher Platz */
	.version a.beta {
		padding: 1px 8px;
		border-radius: 999px;
		background: var(--accent);
		color: var(--accent-text);
		font-weight: 600;
		opacity: 1;
	}

	@media (max-width: 720px) {
		main.with-nav {
			padding-bottom: var(--tabbar-space);
		}
	}
</style>
