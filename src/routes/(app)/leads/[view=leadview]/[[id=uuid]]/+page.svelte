<script lang="ts">
	import { LeadsApp } from '#lib/features/leads/index.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();
</script>

<LeadsApp view={params.view} id={params.id} />
