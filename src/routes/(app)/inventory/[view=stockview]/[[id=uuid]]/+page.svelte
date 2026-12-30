<script lang="ts">
	import {
		BatchRegister,
		MovementRegister,
		StockApp
	} from '#lib/features/inventory/inventory-screens.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();
</script>

{#if params.view === 'batches'}
	<BatchRegister id={params.id} />
{:else if params.view === 'movements'}
	<MovementRegister id={params.id} />
{:else}
	<StockApp view={params.view} id={params.id} />
{/if}
