<script lang="ts">
	import LazyPage from '#lib/components/layout/LazyPage.svelte';
	import { P, session } from '#lib/features/auth/index.ts';
	import { FollowUpsApp } from '#lib/features/leads/followups-app.ts';
	import { FOLLOW_UPS_LIST } from '#lib/features/leads/followups-route-exports.ts';
	import { loadCustomerAccountTray } from '#lib/features/payments/index.ts';
	import { MemberFilterField } from '#lib/features/users/member-filter.ts';
	import { createListState } from '#lib/hooks/index.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();

	// the list's state: URL filters and sort, and the page's own (owners, team, typed search: never the URL); Back brings
	// them back through the snapshot, which holds only opaque keys
	const list = createListState(FOLLOW_UPS_LIST);
	export const snapshot = list.snapshot;
</script>

<!-- the customer's credit account sits on the lead, as in the Leads app -->
<FollowUpsApp id={params.id} listState={list} memberField={MemberFilterField}>
	{#snippet credit(leadId)}
		{#if session.canAny(P.ordersPaymentsRead)}
			<LazyPage load={loadCustomerAccountTray} props={{ leadId }} noun="the credit account">
				{#snippet skeleton()}{/snippet}
			</LazyPage>
		{/if}
	{/snippet}
</FollowUpsApp>
