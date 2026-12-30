<script lang="ts">
	/**
	 * One email-change request in the Approvals app's detail pane, read by its id (the route's `[[id]]`): Go answers it
	 * to its requester or to someone who may decide it, everyone else gets the not-found state. LeadKart staff's queue
	 * (People app) has the request in hand and renders the pane itself (`staff-email-change-exports.ts`).
	 */
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import { detailSkeleton } from '#lib/components/layout/DetailPane.svelte';
	import { emailChangeDetailQuery } from '../queries';
	import CompanyEmailChange from './CompanyEmailChange.svelte';

	type Props = {
		id: string;
		/** the request left the caller's queue (404 on a decision): the app closes the pane */
		onGone?: () => void;
	};
	let { id, onGone }: Props = $props();

	const query = emailChangeDetailQuery(() => id);
</script>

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
