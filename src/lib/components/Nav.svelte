<script lang="ts">
	import { goto } from '$app/navigation';
	import { navigating, page } from '$app/state';
	import { House, Images, Layers, MessageCircle, Shield, UserRound } from '@lucide/svelte';
	import { live } from '#lib/chat-live.svelte.ts';
	import Avatar from './Avatar.svelte';

	let {
		user,
		openTasks = 0,
		viewingAs = null
	}: {
		user: { name: string; role: string };
		/** Offene Aufgaben (Zähler bei «Heute») */
		openTasks?: number;
		/** «Als Beispielperson ansehen»: Profil zeigt diese Person (hinterlegt) */
		viewingAs?: { id: number; name: string } | null;
	} = $props();

	/** Zähler pro Menüpunkt: Heute = offene Aufgaben, Chat = ungelesene Nachrichten */
	const badge = (href: string) => (href === '/' ? openTasks : href === '/chat' ? live.unread : 0);
	const badgeLabel = (href: string, n: number) =>
		href === '/' ? (n === 1 ? 'offene Aufgabe' : 'offene Aufgaben') : 'ungelesen';

	const items = $derived([
		{ href: '/', label: 'Heute', icon: House },
		{ href: '/themen', label: 'Themen', icon: Layers },
		{ href: '/galerie', label: 'Galerie', icon: Images },
		{ href: '/chat', label: 'Chat', icon: MessageCircle },
		{
			href: '/profil',
			label: viewingAs ? viewingAs.name.split(' ')[0] : 'Profil',
			icon: UserRound
		},
		// Auf dem Handy liegt «Admin» im Profil (sonst wird die Leiste zu eng)
		...(user.role === 'admin'
			? [{ href: '/admin', label: 'Admin', icon: Shield, desktopOnly: true }]
			: [])
	]);

	// Beim Wechseln gilt schon das Ziel: Die Markierung springt sofort, nicht erst nach dem Laden
	const path = $derived(navigating.to?.url.pathname ?? page.url.pathname);
	const isActive = (href: string) => (href === '/' ? path === '/' : path.startsWith(href));

	/**
	 * Handy: Antippen selbst erkennen. Rollt die Seite nach dem Scrollen noch aus, stoppt iOS
	 * beim ersten Tipp nur das Rollen und schickt keinen Klick – dann musste man zweimal tippen.
	 */
	function tap(node: HTMLAnchorElement) {
		let start: { x: number; y: number; at: number } | null = null;
		const down = (e: TouchEvent) => {
			const t = e.touches[0];
			start = e.touches.length === 1 ? { x: t.clientX, y: t.clientY, at: Date.now() } : null;
		};
		const up = (e: TouchEvent) => {
			const t = e.changedTouches[0];
			if (!start || !t) return;
			const moved = Math.hypot(t.clientX - start.x, t.clientY - start.y);
			const quick = Date.now() - start.at < 600;
			start = null;
			if (moved > 10 || !quick) return;
			// Kein zusätzlicher Klick danach – wir wechseln selbst
			if (e.cancelable) e.preventDefault();
			void goto(node.getAttribute('href') ?? '/');
		};
		const cancel = () => (start = null);
		node.addEventListener('touchstart', down, { passive: true });
		node.addEventListener('touchend', up);
		node.addEventListener('touchcancel', cancel);
		return {
			destroy() {
				node.removeEventListener('touchstart', down);
				node.removeEventListener('touchend', up);
				node.removeEventListener('touchcancel', cancel);
			}
		};
	}
	const activeItem = (item: { href: string }) => isActive(item.href);

	/**
	 * Seiten mit grossem Titelbild steuern die Kopfzeile am Handy über `header`:
	 * «overlay» = liegt auf dem Bild (Heute), «hidden» = eigene Kopfzeile (Thema).
	 */
	const overlay = $derived(page.data.header === 'overlay');
	const hidden = $derived(page.data.header === 'hidden');
</script>

<header class="app-header" class:overlay class:hidden>
	<a class="brand" href="/" aria-label="Fotocomp, zu Heute">fotocomp<span class="dot">.</span></a>
	<nav>
		{#each items as item (item.href)}
			<a
				href={item.href}
				use:tap
				class:active={activeItem(item)}
				aria-current={activeItem(item) ? 'page' : undefined}
				class:desktop-only={'desktopOnly' in item}
				class:as-other={item.href === '/profil' && !!viewingAs}
				title={item.href === '/profil' && viewingAs
					? `Du siehst Fotocomp als ${viewingAs.name} (Beispiel)`
					: undefined}
			>
				<span class="icon">
					{#if item.href === '/profil' && viewingAs}
						<Avatar name={viewingAs.name} id={viewingAs.id} size={22} />
					{:else}
						<item.icon size={22} strokeWidth={activeItem(item) ? 2.2 : 1.8} />
					{/if}
					{#if badge(item.href)}
						<span
							class="count"
							aria-label="{badge(item.href)} {badgeLabel(item.href, badge(item.href))}"
						>
							{badge(item.href) > 99 ? '99+' : badge(item.href)}
						</span>
					{/if}
				</span>
				<span>{item.label}</span>
			</a>
		{/each}
	</nav>
</header>

<style>
	header {
		position: sticky;
		top: 0;
		z-index: 20;
		display: flex;
		align-items: center;
		gap: 24px;
		height: var(--nav-h);
		padding: 0 var(--gutter);
		background: color-mix(in srgb, var(--bg) 82%, transparent);
		backdrop-filter: blur(16px);
		-webkit-backdrop-filter: blur(16px);
	}

	/* Logo «fotocomp.» mit Punkt in der Akzentfarbe */
	.brand {
		margin-right: auto;
		font-family: var(--font-logo);
		font-size: 17px;
		font-weight: 700;
		letter-spacing: -0.03em;
	}

	.dot {
		color: var(--accent);
	}

	nav {
		display: flex;
		gap: 4px;
		/* Kein Warten auf einen möglichen Doppeltipp zum Zoomen */
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	nav a {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 8px 14px;
		border-radius: 999px;
		color: var(--muted);
		font-size: 14px;
		font-weight: 600;
		transition: color 0.15s;
	}

	nav a.active {
		color: var(--text);
	}

	/* Nur mit Maus: am Handy bliebe der Effekt nach dem Antippen hängen («weisses Symbol») */
	@media (hover: hover) {
		nav a:hover {
			color: var(--text);
		}
	}

	nav a.active {
		background: var(--surface);
		font-weight: 700;
	}

	nav a :global(svg) {
		display: none;
	}

	.icon {
		position: relative;
		display: grid;
	}

	.count {
		position: absolute;
		top: -4px;
		right: -10px;
		min-width: 16px;
		height: 16px;
		padding: 0 4px;
		border-radius: 999px;
		background: var(--accent);
		color: var(--accent-text);
		font-size: 10px;
		font-weight: 800;
		line-height: 16px;
		text-align: center;
	}

	/* Als Beispielperson unterwegs: Profil grün hinterlegt mit Initialen und Vornamen */
	nav a.as-other,
	nav a.as-other.active {
		background: color-mix(in srgb, var(--ok) 22%, transparent);
		color: var(--text);
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ok) 60%, transparent);
	}

	/* Desktop: Zähler neben dem Text statt über dem Symbol */
	@media (min-width: 721px) {
		.count {
			position: static;
			margin-left: 2px;
		}

		.icon {
			order: 1;
		}
	}

	/* Handy: Navigation als schwebende Insel unten */
	@media (max-width: 720px) {
		.desktop-only {
			display: none !important;
		}

		/* backdrop-filter würde die fixierte Leiste unten an den Header binden */
		header {
			position: static;
			height: var(--header-h);
			padding-top: var(--safe-top);
			backdrop-filter: none;
			-webkit-backdrop-filter: none;
			background: var(--bg);
		}

		header.hidden {
			display: none;
		}

		header.overlay {
			position: absolute;
			left: 0;
			right: 0;
			background: none;
			color: #fff;
			text-shadow: 0 1px 8px rgb(0 0 0 / 0.45);
			/* Nur Logo und Menü sind antippbar, der Rest gehört dem Titelbild darunter */
			pointer-events: none;
		}

		header.overlay > * {
			pointer-events: auto;
		}

		nav {
			position: fixed;
			z-index: 30;
			left: 16px;
			right: 16px;
			bottom: var(--tabbar-bottom);
			max-width: 480px;
			margin: 0 auto;
			height: 64px;
			padding: 0 6px;
			display: grid;
			grid-template-columns: repeat(5, minmax(0, 1fr));
			align-items: center;
			gap: 0;
			border-radius: 999px;
			background: var(--tabbar-bg);
			backdrop-filter: blur(20px);
			-webkit-backdrop-filter: blur(20px);
			border: 1px solid var(--tabbar-edge);
			box-shadow: var(--tabbar-shadow);
		}

		nav a {
			flex-direction: column;
			justify-content: center;
			gap: 2px;
			height: 52px;
			padding: 0;
			font-size: 11px;
			font-weight: 600;
		}

		nav a.active {
			background: var(--tabbar-active);
			font-weight: 700;
		}

		nav a :global(svg) {
			display: block;
		}
	}
</style>
