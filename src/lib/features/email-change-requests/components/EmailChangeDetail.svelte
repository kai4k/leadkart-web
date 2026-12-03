<script lang="ts">
	/**
	 * One email-change request in a detail pane. In the Approvals app it is read by its id (the route's `[[id]]`): Go
	 * answers it to its requester or to someone who may decide it, everyone else gets the not-found state. In LeadKart
	 * staff's queue (People app) the request is already in hand (the queue lists it; there is no read by id for staff):
	 * pass it with `staffDecisions`.
	 */
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import { detailSkeleton } from '#lib/components/layout/DetailPane.svelte';
	import { emailChangeDetailQuery } from '../queries';
	import type { EmailChangeRequest } from '../schemas';
	import type { StaffDecisions } from '../types';
	import CompanyEmailChange from './CompanyEmailChange.svelte';
	import EmailChangePane from './EmailChangePane.svelte';

	type Props = {
		/** the request to read (the Approvals app) */
		id?: string;
		/** staff's queue: the request itself and its decisions (the People app owns LeadKart staff's routes) */
		request?: EmailChangeRequest;
		staffDecisions?: StaffDecisions;
		/** the request left the caller's queue (404 on a decision): the app closes the pane */
		onGone?: () => void;
	};
	let { id = '', request, staffDecisions, onGone }: Props = $props();

	// asked only when the request is not in hand
	const query = emailChangeDetailQuery(
		() => id,
		() => request === undefined
	);
</script>

{#if request && staffDecisions}
	<EmailChangePane {request} decisions={staffDecisions} staff {onGone} />
{:else if request}
	<CompanyEmailChange {request} {onGone} />
{:else}
	<QueryState
		{query}
		noun="email change request"
		notFound="This request is no longer available to you."
		skeleton={detailSkeleton}
	>
		{#snippet children(found)}
			<CompanyEmailChange request={found} {onGone} />
		{/snippet}
	</QueryState>
{/if}
