<script lang="ts">
	import LazyPage from '#lib/components/layout/LazyPage.svelte';
	import { P, session } from '#lib/features/auth/index.ts';
	import { LeadsApp } from '#lib/features/leads/leads-screens.ts';
	import { LEADS_LIST } from '#lib/features/leads/list-config.ts';
	import { loadCustomerAccountTray } from '#lib/features/payments/index.ts';
	import { MemberFilterField } from '#lib/features/users/member-filter.ts';
	import { createListState } from '#lib/hooks/index.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();

	// the list's state: URL filters and sort, and the page's own (owners, team, typed search: never the URL); Back brings
	// them back through the snapshot, which holds only opaque keys
	const list = createListState(LEADS_LIST, () => params.view);
	export const snapshot = list.snapshot;
</script>

<!-- the customer's credit account sits on the lead, for a caller who may read payments; its chunk comes with the open
     lead, not with the list, and nothing stands in for it while it loads (the tray itself shows only once it has data) -->
<LeadsApp view={params.view} id={params.id} listState={list} memberField={MemberFilterField}>
	{#snippet credit(leadId)}
		{#if session.canAny(P.ordersPaymentsRead)}
			<LazyPage load={loadCustomerAccountTray} props={{ leadId }} noun="the credit account">
				{#snippet skeleton()}{/snippet}
			</LazyPage>
		{/if}
	{/snippet}
</LeadsApp>
