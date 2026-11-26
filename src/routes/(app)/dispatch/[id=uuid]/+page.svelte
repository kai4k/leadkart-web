<script lang="ts">
	import { page } from '$app/state';
	import { ConsignmentNoteDetail } from '#lib/features/dispatch/index.ts';

	const id = $derived(page.params.id ?? '');
</script>

<svelte:head><title>Consignment note · LeadKart</title></svelte:head>

{#key id}
	<ConsignmentNoteDetail {id} />
{/key}
