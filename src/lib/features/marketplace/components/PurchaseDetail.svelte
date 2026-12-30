<script lang="ts">
	/**
	 * One purchase of the company: the lead as it was sold (masked), what it cost, who bought it and when, and its lead
	 * in your Leads ("Added to an existing lead" when the number was already there). A purchase that stalled, or was
	 * confirmed but not yet linked, offers Try again.
	 */
	import { createRowSubmit } from '#lib/api/command-submit.ts';
	import { resolve } from '$app/paths';
	import { offers } from '#lib/api/impersonation-offered-actions.ts';
	import { codeCopy } from '#lib/api/code-copy.ts';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import { Alert, Badge, Button, DescriptionList } from '#lib/components/ui/index.ts';
	import { ACTION, P, session } from '#lib/features/auth/index.ts';
	import { memberNamesQuery } from '#lib/features/users/index.ts';
	import { retryPurchaseMutation } from '../mutations';
	import { purchaseQuery } from '../queries';
	import { buyerName, toPurchaseView } from '../view-models';

	let { id }: { id: string } = $props();

	const detail = purchaseQuery(() => id);
	const retry = retryPurchaseMutation();
	const submitRetry = createRowSubmit(retry, () => detail.data);
	const names = memberNamesQuery(() => (detail.data ? [detail.data.buyer_membership_id] : []));
	const me = $derived(session.principal?.membershipId ?? '');
	const canRetry = $derived(
		session.canAny(P.marketplaceLeadsPurchase) &&
			offers(session.capabilities, 'POST /v1/marketplace/purchases/{purchaseId}/retry')
	);
	const canOpenLeads = $derived(session.canAny(...ACTION.leadRead));
	const leadsPath = (crmId: string) =>
		resolve('/(app)/leads/[view=leadview]/[[id=uuid]]', { view: 'all', id: crmId });
</script>

<QueryState query={detail} noun="purchase" notFound="This purchase is no longer available to you.">
	{#snippet children(raw)}
		{@const p = toPurchaseView(raw)}
		{@const needsRetry =
			canRetry && (p.stalled || (p.state === 'confirmed' && p.crmLeadId === null))}
		<DetailPane testId="marketplace-purchase-detail" footer={needsRetry ? retryFooter : undefined}>
			{#snippet title()}<span data-testid="purchase-title">
					{p.lead?.title ?? 'Lead'}
				</span>{/snippet}
			{#snippet meta()}<p>{[p.lead?.place, p.lead?.state].filter(Boolean).join(' · ')}</p>{/snippet}
			{#snippet badge()}<Badge variant={p.stateTone}>{p.stateLabel}</Badge>{/snippet}

			{#if p.state === 'failed'}
				<Alert variant="tray" tone="danger">
					{(p.failureCode ? codeCopy(p.failureCode) : undefined) ??
						'The purchase did not go through.'}
				</Alert>
			{:else if p.confirming}
				<Alert variant="tray" tone="warning">
					Confirming… It will be in your Leads in a moment.
				</Alert>
			{/if}
			{#if retry.isError}
				<Alert variant="tray" tone="danger">Could not try again. Try once more in a moment.</Alert>
			{/if}

			<DescriptionList
				items={[
					{
						label: 'Price',
						value: p.price.listText ? `${p.price.text} (list ${p.price.listText})` : p.price.text
					},
					{ label: 'Bought', value: p.boughtAt },
					{ label: 'Bought by', value: buyerName(p.buyerMembershipId, me, names.data) },
					{ label: 'Tier', value: p.lead?.tier.label }
				]}
			/>

			{#if p.crmLeadId}
				<p class="flex flex-wrap items-center gap-2">
					<span class="text-muted-foreground">
						{p.linkedExisting ? 'Added to an existing lead.' : 'In your Leads.'}
					</span>
					{#if canOpenLeads}
						<Button size="sm" variant="secondary" href={leadsPath(p.crmLeadId)}>
							Open in Leads
						</Button>
					{/if}
				</p>
			{/if}
		</DetailPane>

		{#snippet retryFooter()}
			<Button
				onclick={() => void submitRetry({ id: raw.id, lead_id: raw.lead_id }).catch(() => {})}
				disabled={retry.isPending}
				data-testid="retry-purchase"
			>
				Try again
			</Button>
		{/snippet}
	{/snippet}
</QueryState>
