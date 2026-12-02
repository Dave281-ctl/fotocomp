<script lang="ts">
	import { enhance } from '$app/forms';
	import { onMount } from 'svelte';
	import { ZoomIn, ZoomOut } from '@lucide/svelte';

	type Crop = { left: number; top: number; size: number };

	let {
		src,
		width,
		height,
		crop: initial,
		action,
		onclose
	}: {
		/** Kopie des Originals */
		src: string;
		/** Grösse der Kopie in px */
		width: number;
		height: number;
		/** Bisheriger Ausschnitt in px der Kopie */
		crop: Crop;
		/** Formular-Aktion, die den Ausschnitt speichert */
		action: string;
		onclose: () => void;
	} = $props();

	/** Kleinster Ausschnitt in px (wie auf dem Server): so stark lässt sich höchstens zoomen. */
	const MIN_CROP = 64;
	const maxSize = $derived(Math.min(width, height));
	const minSize = $derived(Math.min(MIN_CROP, maxSize));

	// Der Zustand ist der Ausschnitt selbst (in px der Kopie); die Anzeige rechnet daraus.
	// Startwert, danach bewegt man den Ausschnitt selbst
	// svelte-ignore state_referenced_locally
	let crop = $state<Crop>({ ...initial });
	let stageSize = $state(0);
	let loaded = $state(false);
	let saving = $state(false);

	/** Kreis: 84 % der Fläche, darum herum sieht man das Bild abgedunkelt. */
	const circle = $derived(stageSize * 0.84);
	const margin = $derived((stageSize - circle) / 2);
	const scale = $derived(circle / crop.size);

	function clamp(next: Crop): Crop {
		const size = Math.min(maxSize, Math.max(minSize, next.size));
		return {
			size,
			left: Math.min(Math.max(0, next.left), width - size),
			top: Math.min(Math.max(0, next.top), height - size)
		};
	}

	/** Verschiebt um dx/dy Bildschirm-Pixel. */
	function pan(dx: number, dy: number) {
		crop = clamp({ ...crop, left: crop.left - dx / scale, top: crop.top - dy / scale });
	}

	/** Zoomt so, dass der Bildpunkt unter (x, y) an seiner Stelle bleibt. */
	function zoomTo(size: number, x = stageSize / 2, y = stageSize / 2) {
		const newSize = Math.min(maxSize, Math.max(minSize, size));
		const ix = crop.left + (x - margin) / scale;
		const iy = crop.top + (y - margin) / scale;
		const newScale = circle / newSize;
		crop = clamp({
			size: newSize,
			left: ix - (x - margin) / newScale,
			top: iy - (y - margin) / newScale
		});
	}

	// Regler: 0 = ganzes Bild, 100 = stärkster Zoom (logarithmisch, fühlt sich gleichmässig an)
	const zoom = $derived(
		maxSize === minSize ? 0 : (Math.log(maxSize / crop.size) / Math.log(maxSize / minSize)) * 100
	);
	const sizeForZoom = (z: number) => maxSize / Math.pow(maxSize / minSize, z / 100);

	// ------------------------------------------------ Ziehen und Zwei-Finger-Zoom
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- nur Rechenhilfe, nicht angezeigt
	const pointers = new Map<number, { x: number; y: number }>();
	let stage: HTMLDivElement;

	function local(e: PointerEvent) {
		const r = stage.getBoundingClientRect();
		return { x: e.clientX - r.left, y: e.clientY - r.top };
	}

	function onpointerdown(e: PointerEvent) {
		stage.setPointerCapture(e.pointerId);
		pointers.set(e.pointerId, local(e));
	}

	function onpointermove(e: PointerEvent) {
		const prev = pointers.get(e.pointerId);
		if (!prev) return;
		const next = local(e);
		if (pointers.size === 1) {
			pan(next.x - prev.x, next.y - prev.y);
		} else {
			// Zwei Finger: Abstand bestimmt den Zoom, die Mitte verschiebt
			const other = [...pointers.entries()].find(([id]) => id !== e.pointerId)![1];
			const before = Math.hypot(prev.x - other.x, prev.y - other.y);
			const after = Math.hypot(next.x - other.x, next.y - other.y);
			const mid = { x: (prev.x + other.x) / 2, y: (prev.y + other.y) / 2 };
			if (before > 0 && after > 0) zoomTo((crop.size * before) / after, mid.x, mid.y);
			pan((next.x - prev.x) / 2, (next.y - prev.y) / 2);
		}
		pointers.set(e.pointerId, next);
	}

	function onpointerup(e: PointerEvent) {
		pointers.delete(e.pointerId);
	}

	function onwheel(e: WheelEvent) {
		e.preventDefault();
		const r = stage.getBoundingClientRect();
		zoomTo(crop.size * Math.exp(e.deltaY * 0.002), e.clientX - r.left, e.clientY - r.top);
	}

	function onkeydown(e: KeyboardEvent) {
		const step = 10;
		const moves: Record<string, [number, number]> = {
			ArrowLeft: [step, 0],
			ArrowRight: [-step, 0],
			ArrowUp: [0, step],
			ArrowDown: [0, -step]
		};
		if (moves[e.key]) pan(...moves[e.key]);
		else if (e.key === '+') zoomTo(crop.size / 1.1);
		else if (e.key === '-') zoomTo(crop.size * 1.1);
		else return;
		e.preventDefault();
	}

	// Escape schliesst; die Seite darunter scrollt nicht mit
	onMount(() => {
		const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !saving && onclose();
		document.addEventListener('keydown', onKey);
		const overflow = document.body.style.overflow;
		document.body.style.overflow = 'hidden';
		return () => {
			document.removeEventListener('keydown', onKey);
			document.body.style.overflow = overflow;
		};
	});
</script>

<div class="cropper" role="dialog" aria-modal="true" aria-labelledby="cropper-title">
	<div class="panel">
		<h2 id="cropper-title">Profilbild ausrichten</h2>

		<!-- Mit Maus, Fingern und Pfeiltasten verschiebbar -->
		<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
		<div
			class="stage"
			bind:this={stage}
			bind:clientWidth={stageSize}
			tabindex="0"
			role="application"
			aria-label="Bildausschnitt: mit den Pfeiltasten verschieben, mit + und − zoomen"
			{onpointerdown}
			{onpointermove}
			{onpointerup}
			onpointercancel={onpointerup}
			{onwheel}
			{onkeydown}
		>
			<img
				{src}
				alt=""
				draggable="false"
				class:loaded
				onload={() => (loaded = true)}
				style:width="{width * scale}px"
				style:height="{height * scale}px"
				style:transform="translate({margin - crop.left * scale}px, {margin - crop.top * scale}px)"
			/>
			<span class="ring" style:inset="{margin}px"></span>
		</div>

		<p class="muted small hint">Ziehen zum Verschieben · mit zwei Fingern oder dem Regler zoomen</p>

		<label class="zoom">
			<ZoomOut size={18} />
			<input
				type="range"
				min="0"
				max="100"
				step="0.5"
				value={zoom}
				aria-label="Zoom"
				oninput={(e) => zoomTo(sizeForZoom(Number(e.currentTarget.value)))}
			/>
			<ZoomIn size={18} />
		</label>

		<form
			method="POST"
			{action}
			use:enhance={() => {
				saving = true;
				return async ({ update }) => {
					await update();
					saving = false;
					onclose();
				};
			}}
		>
			<input type="hidden" name="left" value={Math.round(crop.left)} />
			<input type="hidden" name="top" value={Math.round(crop.top)} />
			<input type="hidden" name="size" value={Math.round(crop.size)} />
			<div class="actions">
				<button type="button" class="btn ghost" disabled={saving} onclick={onclose}>
					Abbrechen
				</button>
				<button class="btn primary" disabled={saving || !loaded}>
					{saving ? 'Wird gespeichert …' : 'Übernehmen'}
				</button>
			</div>
		</form>
	</div>
</div>

<style>
	.cropper {
		position: fixed;
		inset: 0;
		z-index: 100;
		display: grid;
		place-items: center;
		padding: 16px;
		background: rgb(0 0 0 / 0.7);
	}

	.panel {
		display: flex;
		flex-direction: column;
		gap: 14px;
		width: min(100%, 400px);
		padding: 20px;
		border-radius: var(--radius);
		background: var(--surface);
	}

	h2 {
		font-size: 20px;
	}

	.stage {
		position: relative;
		overflow: hidden;
		aspect-ratio: 1;
		border-radius: var(--radius-sm);
		background: #000;
		cursor: grab;
		touch-action: none;
		user-select: none;
	}

	.stage:active {
		cursor: grabbing;
	}

	.stage:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 3px;
	}

	img {
		position: absolute;
		top: 0;
		left: 0;
		max-width: none;
		transform-origin: 0 0;
		opacity: 0;
		pointer-events: none;
		transition: opacity 0.2s;
	}

	img.loaded {
		opacity: 1;
	}

	/* Kreis = späteres Profilbild; ausserhalb abgedunkelt */
	.ring {
		position: absolute;
		border: 2px solid rgb(255 255 255 / 0.9);
		border-radius: 50%;
		box-shadow: 0 0 0 9999px rgb(0 0 0 / 0.55);
		pointer-events: none;
	}

	.hint {
		text-align: center;
	}

	.zoom {
		display: flex;
		align-items: center;
		gap: 10px;
		color: var(--muted);
	}

	.zoom input {
		flex: 1;
		accent-color: var(--accent);
	}

	.actions {
		display: flex;
		justify-content: flex-end;
		gap: 8px;
	}
</style>
