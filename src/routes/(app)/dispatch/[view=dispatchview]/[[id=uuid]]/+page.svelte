<script lang="ts">
	import { DispatchApp } from '#lib/features/dispatch/index.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();
</script>

<DispatchApp view={params.view} id={params.id} />
