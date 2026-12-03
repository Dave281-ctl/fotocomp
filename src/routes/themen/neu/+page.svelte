<script lang="ts">
	import BackLink from '#lib/components/BackLink.svelte';
	import ThemeForm from '#lib/components/ThemeForm.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const values = $derived(
		form?.values ?? {
			title: '',
			description: '',
			startDate: data.today,
			endDate: null,
			rhythm: 'daily' as const,
			weeklyVoteDay: 1, // Montag
			feedbackDay: null,
			feedbackTime: null,
			feedbackHours: 24
		}
	);
</script>

<svelte:head><title>Neues Thema · Fotocomp</title></svelte:head>

<div class="page narrow stack" style="--gap: 32px">
	<div class="stack" style="--gap: 6px">
		<BackLink href="/themen" label="Themen" />
		<p class="eyebrow">Themen</p>
		<h1>Neues Thema</h1>
	</div>
	<ThemeForm
		{values}
		people={data.people}
		access={form?.access}
		selfId={data.user?.id}
		error={form?.error}
		submitLabel="Thema erstellen"
	/>
</div>
