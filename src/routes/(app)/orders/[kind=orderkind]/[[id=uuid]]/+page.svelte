<script lang="ts">
	import { OrdersApp } from '#lib/features/orders/orders-screens.ts';
	import { PriceListsApp } from '#lib/features/price-lists/index.ts';
	import { SchemesApp } from '#lib/features/schemes/index.ts';
	import { MemberFilterField } from '#lib/features/users/member-filter.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();
</script>

{#key params.kind}
	{#if params.kind === 'schemes'}
		<SchemesApp id={params.id} />
	{:else if params.kind === 'price-lists'}
		<PriceListsApp id={params.id} />
	{:else}
		<OrdersApp kind={params.kind} id={params.id} memberField={MemberFilterField} />
	{/if}
{/key}
