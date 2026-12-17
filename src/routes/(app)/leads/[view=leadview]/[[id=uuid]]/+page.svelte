<script lang="ts">
	import LazyPage from '#lib/components/layout/LazyPage.svelte';
	import { P, session } from '#lib/features/auth/index.ts';
	import { LeadsApp } from '#lib/features/leads/app.ts';
	import { LEAD_LIST_KEY, LEAD_PAGE_FILTERS } from '#lib/features/leads/filter-fields.ts';
	import { loadCustomerAccountTray } from '#lib/features/payments/index.ts';
	import { MemberFilterField } from '#lib/features/users/member-filter.ts';
	import { createPageFilters } from '#lib/hooks/index.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();

	// the owner filter is page state (never the URL); Back brings it back through the snapshot, which holds only a key
	const pageFilters = createPageFilters(LEAD_PAGE_FILTERS, LEAD_LIST_KEY);
	export const snapshot = pageFilters.snapshot;
</script>

<!-- the customer's credit account sits on the lead, for a caller who may read payments; its chunk comes with the open
     lead, not with the list, and nothing stands in for it while it loads (the tray itself shows only once it has data) -->
<LeadsApp view={params.view} id={params.id} {pageFilters} memberField={MemberFilterField}>
	{#snippet credit(leadId)}
		{#if session.canAny(P.ordersPaymentsRead)}
			<LazyPage load={loadCustomerAccountTray} props={{ leadId }} noun="the credit account">
				{#snippet skeleton()}{/snippet}
			</LazyPage>
		{/if}
	{/snippet}
</LeadsApp>
