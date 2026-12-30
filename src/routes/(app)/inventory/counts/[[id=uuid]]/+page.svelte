<script lang="ts">
	import { session } from '#lib/features/auth/index.ts';
	import { STOCK_NAV_LABEL, stockViews } from '#lib/features/inventory/views.ts';
	import { StockCountsApp } from '#lib/features/stock-counts/stock-counts-screens.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();
</script>

<StockCountsApp
	id={params.id}
	nav={{
		items: stockViews(session.capabilities, session.inTenantContext),
		label: STOCK_NAV_LABEL
	}}
/>
