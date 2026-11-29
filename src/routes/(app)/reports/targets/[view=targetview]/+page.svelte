<script lang="ts">
	import { TargetsApp } from '#lib/features/targets/index.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();
</script>

<TargetsApp view={params.view} />
