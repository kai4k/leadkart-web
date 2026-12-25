<script lang="ts">
	import { ActivityTargetsApp } from '#lib/features/performance/index.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();
</script>

<ActivityTargetsApp view={params.view} />
