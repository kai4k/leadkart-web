<!-- src/lib/features/orders/components/OrderFilters.svelte -->
<script lang="ts" module>
	import type { FilterBarField } from '#lib/components/data/index.ts';
	import { ORDER_STATE_OPTIONS } from '#lib/features/orders/view-models.ts';

	/**
	 * Field configuration consumed by the foundation FilterBar. Each
	 * `OrderListFilters` key maps to a URL query parameter; the URL is
	 * the single source of truth (`UseUrlFilters`). Only what Go filters by:
	 * one state, the customer, a placed range (the list has no search, sort or totals).
	 */
	export type OrderListFilters = {
		status?: string;
		customer_lead_id?: string;
		placed_from?: string;
		placed_to?: string;
	} & Record<string, string | string[] | undefined>;

	export const orderFilterFields: FilterBarField[] = [
		{
			key: 'status',
			label: 'Status',
			type: 'select',
			options: ORDER_STATE_OPTIONS.map((o) => ({ ...o }))
		},
		{ key: 'placed', label: 'Placed', type: 'date-range' }
	];
</script>
