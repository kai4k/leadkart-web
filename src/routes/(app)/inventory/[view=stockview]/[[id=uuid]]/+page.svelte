<script lang="ts">
	import { StockApp } from '#lib/features/inventory/index.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();
</script>

<StockApp view={params.view} id={params.id} />
