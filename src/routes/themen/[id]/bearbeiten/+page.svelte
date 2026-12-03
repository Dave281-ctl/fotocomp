<script lang="ts">
	import BackLink from '#lib/components/BackLink.svelte';
	import ThemeForm from '#lib/components/ThemeForm.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>Thema bearbeiten · Fotocomp</title></svelte:head>

<div class="page narrow stack" style="--gap: 32px">
	<div class="stack" style="--gap: 6px">
		<BackLink href="/themen/{data.theme.id}" label={data.theme.title} />
		<p class="eyebrow">Thema bearbeiten</p>
		<h1>{data.theme.title}</h1>
	</div>
	<ThemeForm
		values={form?.values ?? data.theme}
		people={data.people}
		access={form?.access ?? data.access}
		selfId={data.theme.createdBy}
		rhythmLocked={data.rhythmLocked}
		error={form?.error}
		submitLabel="Speichern"
	/>
</div>
