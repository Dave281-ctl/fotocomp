<script lang="ts">
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import ChatList from '#lib/components/chat/ChatList.svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	/**
	 * Handy: Chatliste und Unterhaltung sind getrennte Seiten (wie bisher).
	 * Computer: Liste links, Unterhaltung rechts (wie WhatsApp Web).
	 */
	const split = $derived(page.route.id === '/chat' || page.route.id === '/chat/[id]');
	const open = $derived(page.route.id === '/chat/[id]');

	// Die Liste neben einer offenen Unterhaltung nur am Computer anzeigen
	let desktop = $state(false);
	onMount(() => {
		const query = matchMedia('(min-width: 721px)');
		desktop = query.matches;
		const update = () => (desktop = query.matches);
		query.addEventListener('change', update);
		return () => query.removeEventListener('change', update);
	});
</script>

{#if split}
	<div class="page chat-split" class:open>
		{#if !open || desktop}
			<aside class="list">
				<ChatList
					chats={data.chats}
					covers={data.covers}
					active={open ? Number(page.params.id) : null}
				/>
			</aside>
		{/if}
		<section class="conv">{@render children()}</section>
	</div>
{:else}
	{@render children()}
{/if}

<style>
	/* Handy: entweder Liste oder Unterhaltung */
	@media (max-width: 720px) {
		.chat-split {
			max-width: 560px;
		}

		.chat-split:not(.open) .conv {
			display: none;
		}
	}

	/* Computer: zwei Spalten, die volle Höhe unter der Kopfzeile */
	@media (min-width: 721px) {
		.chat-split {
			display: grid;
			grid-template-columns: 360px minmax(0, 1fr);
			gap: 24px;
			height: calc(100dvh - var(--header-h));
			padding-top: 16px;
			padding-bottom: 24px;
		}

		.list {
			min-height: 0;
			overflow-y: auto;
			scrollbar-width: thin;
		}

		.conv {
			min-height: 0;
		}
	}
</style>
