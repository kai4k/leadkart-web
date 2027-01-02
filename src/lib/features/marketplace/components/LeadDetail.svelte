<script lang="ts">
	/**
	 * A lead of the storefront in its detail pane: the card's facts, how it is priced, the verification history (dates and
	 * outcomes only, never who called or what was said) and whether the buyer's consent is recorded. Its one action is
	 * Buy (hidden without the permission or while impersonating, off with the reason while the allowance blocks it); a
	 * request shows "Confirming…" until Go has linked the CRM lead, then "Open in Leads".
	 */
	import { onDestroy } from 'svelte';
	import { resolve } from '$app/paths';
	import { offers } from '#lib/api/impersonation-offered-actions.ts';
	import { codeCopy } from '#lib/api/code-copy.ts';
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import { Alert, Badge, Button, DescriptionList } from '#lib/components/ui/index.ts';
	import { ACTION, P, session } from '#lib/features/auth/index.ts';
	import { createBuyFlow } from '../buy-flow.svelte';
	import { EARLIER_REQUEST_TEXT } from '../checkout';
	import { leadDetailQuery } from '../queries';
	import { purchaseSettled, purchaseStatus, toLeadDetail } from '../view-models';
	import QuoteBreakdown from './QuoteBreakdown.svelte';

	const loadBuyDialog = () => import('./BuyDialog.svelte');

	let {
		id,
		block = null,
		allowanceAfter
	}: {
		id: string;
		/** why buying is closed today (Go's `account_block`, or the account's own dates): the Buy button says it */
		block?: string | null;
		/** "37 of 50 left after this", for the confirmation */
		allowanceAfter?: string;
	} = $props();

	const detail = leadDetailQuery(() => id);
	const flow = createBuyFlow(() => detail.data);
	onDestroy(flow.stop);

	const canBuy = $derived(
		session.canAny(P.marketplaceLeadsPurchase) &&
			offers(session.capabilities, 'POST /v1/marketplace/purchases')
	);
	const canOpenLeads = $derived(session.canAny(...ACTION.leadRead));
	const failureText = (code: string | null) =>
		(code ? codeCopy(code) : undefined) ?? 'The purchase did not go through.';
	const blockText = $derived(
		block ? (codeCopy(block) ?? 'Buying is not available right now.') : ''
	);
	// a purchase the read finds still going through (the lead reopened later, or a lost answer) is watched from here
	$effect(() => {
		const p = detail.data?.purchase;
		if (p && flow.watch.state === 'idle' && !purchaseSettled(p)) flow.watch.start(p.id, p);
	});
	const leadsPath = (crmId: string) =>
		resolve('/(app)/leads/[view=leadview]/[[id=uuid]]', { view: 'all', id: crmId });
</script>

<QueryState query={detail} noun="lead" notFound="This lead is no longer on sale.">
	{#snippet children(raw)}
		{@const lead = toLeadDetail(raw)}
		{@const status = purchaseStatus(
			flow.watch.purchase ??
				(lead.purchase
					? {
							state: lead.purchase.state,
							crm_lead_id: lead.purchase.crmLeadId,
							failure_code: lead.purchase.failureCode
						}
					: null),
			// a lost answer (Go says it is going through) reads as watching until the lead's own purchase is known
			flow.confirming && flow.watch.state === 'idle' ? 'watching' : flow.watch.state,
			failureText
		)}
		{@const owned = lead.owned || status?.crmLeadId != null}
		<DetailPane testId="marketplace-lead-detail" footer={canBuy && !owned ? buyFooter : undefined}>
			{#snippet title()}<span data-testid="lead-title">{lead.title}</span>{/snippet}
			{#snippet meta()}
				<p>{[lead.place, lead.state, lead.pincode].filter(Boolean).join(' · ')}</p>
			{/snippet}
			{#snippet badge()}<Badge variant={lead.tier.tone}>{lead.tier.label}</Badge>{/snippet}

			{#if status}
				<Alert
					variant="tray"
					tone={status.tone === 'danger'
						? 'danger'
						: status.tone === 'success'
							? 'info'
							: 'warning'}
					data-testid="purchase-status"
				>
					<span>{status.text}</span>
					{#if flow.assigneeKept}<span>{EARLIER_REQUEST_TEXT}</span>{/if}
					{#if status.crmLeadId && canOpenLeads}
						<Button size="sm" variant="secondary" href={leadsPath(status.crmLeadId)}>
							Open in Leads
						</Button>
					{/if}
				</Alert>
			{:else if flow.error}
				<Alert variant="tray" tone="danger" data-testid="purchase-status">{flow.error}</Alert>
			{:else if owned}
				<Alert variant="tray" tone="info" data-testid="purchase-status">
					Your company already bought this lead.
				</Alert>
			{/if}

			<DescriptionList
				items={[
					{ label: 'Slots', value: lead.slots.text },
					{ label: 'Verified', value: lead.verifiedWhen },
					{ label: 'Quality', value: lead.quality.replace('Quality ', '') },
					{ label: 'About the buyer', value: lead.chips.join(' · '), span: 2 },
					{ label: 'Consent recorded', value: lead.consentRecorded ? 'Yes' : 'No' },
					{ label: 'Note', value: lead.note, span: 2, multiline: true }
				]}
			/>

			<section aria-labelledby="quote-h" class="flex flex-col gap-2">
				<h3 id="quote-h" class="h6">Price</h3>
				<QuoteBreakdown rows={lead.breakdown} />
			</section>

			{#if lead.history.length > 0}
				<section aria-labelledby="history-h" class="flex flex-col gap-2">
					<h3 id="history-h" class="h6">Verification</h3>
					<ul class="flex flex-col gap-1" data-testid="verification-history">
						{#each lead.history as call, i (`${i}-${call.at}-${call.outcome}`)}
							<li class="flex justify-between gap-4">
								<span>{call.at}</span><span class="text-muted-foreground">{call.outcome}</span>
							</li>
						{/each}
					</ul>
				</section>
			{/if}
		</DetailPane>

		{#snippet buyFooter()}
			{#if blockText}
				<p id="buy-block" class="caption text-muted-foreground" data-testid="buy-block">
					{blockText}
				</p>
			{:else if lead.slots.left <= 0}
				<p id="buy-block" class="caption text-muted-foreground">All slots of this lead are sold.</p>
			{/if}
			<Button
				onclick={() => flow.ask()}
				disabled={Boolean(blockText) ||
					lead.slots.left <= 0 ||
					flow.requesting ||
					Boolean(status?.busy)}
				aria-describedby={blockText || lead.slots.left <= 0 ? 'buy-block' : undefined}
				data-testid="buy-button"
			>
				Buy
			</Button>
		{/snippet}

		<LazyComponent
			load={loadBuyDialog}
			when={flow.asking}
			onerror={() => flow.cancel()}
			props={{
				open: flow.asking,
				lead,
				allowanceAfter,
				loading: flow.requesting,
				onConfirm: (assignTo?: string) => flow.buy(lead.id, assignTo),
				onOpenChange: (o: boolean) => {
					if (!o) flow.cancel();
				}
			}}
		/>
	{/snippet}
</QueryState>
