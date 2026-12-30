<script lang="ts">
	import { CustomerFilterField } from '#lib/features/leads/customer-filter.ts';
	import { SupplierFilterField } from '#lib/features/purchase/supplier-filter.ts';
	import { REPORTS } from '#lib/features/reports/report-catalogue.ts';
	import { ReportPage } from '#lib/features/reports/reports-screens.ts';
	import { reportParams } from '#lib/features/reports/index.ts';
	import { MemberFilterField } from '#lib/features/users/member-filter.ts';
	import { createPageFilters } from '#lib/hooks/use-page-filters.svelte.ts';
	import { page } from '$app/state';
	import { businessDay } from '#lib/utils/business-time.ts';
	import type { PageProps } from './$types';

	let { data, params }: PageProps = $props();

	// the people picked: page state, never the URL (rule 10); one set for the reports, each reads its own keys
	const pageFilters = createPageFilters<{
		customer_id: string | undefined;
		seller_id: string | undefined;
		supplier_id: string | undefined;
		product_id: string | undefined;
		rep: string | undefined;
	}>(
		{
			customer_id: { type: 'string', label: 'Customer' },
			seller_id: { type: 'string', label: 'Sales person', member: true },
			supplier_id: { type: 'string', label: 'Supplier' },
			// no field of its own: picked by opening a product's row
			product_id: { type: 'string', label: 'Product' },
			rep: { type: 'string', label: 'Rep', member: true }
		},
		'reports'
	);
	export const snapshot = pageFilters.snapshot;

	const pickers = {
		customer_id: CustomerFilterField,
		seller_id: MemberFilterField,
		supplier_id: SupplierFilterField,
		rep: MemberFilterField
	};

	const entry = $derived(REPORTS[params.report]);
	const picked = $derived(
		Object.fromEntries(
			(entry.pickers ?? []).map(({ key }) => [
				key,
				pageFilters.values[key as keyof typeof pageFilters.values]
			])
		)
	);
	const query = $derived(
		reportParams(entry, page.url.searchParams, picked, businessDay(new Date()))
	);
</script>

{#key entry.key}
	<ReportPage
		{entry}
		{query}
		caps={data.capabilities}
		inTenantContext={data.inTenantContext}
		{pageFilters}
		{pickers}
	/>
{/key}
