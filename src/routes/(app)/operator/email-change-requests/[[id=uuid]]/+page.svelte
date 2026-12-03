<script lang="ts">
	import { page } from '$app/state';
	import { StaffEmailChanges } from '#lib/features/operator/people/index.ts';
</script>

<svelte:head><title>People · LeadKart</title></svelte:head>

<StaffEmailChanges id={page.params.id} />
