<script lang="ts">
	/**
	 * What a customer owed at the cut-over to LeadKart (an opening receivable, imported from the old books): one open
	 * bill or the ledger difference, what credit was applied to it and what is still owed.
	 * It is its own resource (`GET /orders/opening-receivables/{id}`), not an invoice: it takes
	 * receipts (the footer's one action, for a caller who may record payments), never a cheque, a reminder or a new due
	 * date. A negative opening is a credit (an advance received): nothing to collect.
	 */
	import { resolve } from '$app/paths';
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import LinkedRecords from '#lib/components/data/LinkedRecords.svelte';
	import OpeningBillGaps from '#lib/components/feedback/OpeningBillGaps.svelte';
	import { openingLine } from '#lib/components/feedback/opening-words.ts';
	import { Badge, Button, DescriptionList } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { loadRecordReceiptSheet } from '#lib/features/credit/index.ts';
	import { formatDate } from '#lib/utils/format.ts';
	import { fillOpeningBillNumberMutation, openingReceivableQuery } from '../queries';
	import { dueDistance, openingFacts, openingStatusView } from '../view-models';

	let { id }: { id: string } = $props();

	const detail = openingReceivableQuery(() => id);
	const canRecord = $derived(session.canAny(P.ordersPaymentsRecord));
	// a bill an import landed without its number takes one, once, from whoever imports Open bills (lane OA)
	const canFill = $derived(session.canAny(P.ordersCustomersImport));
	const fill = fillOpeningBillNumberMutation();
	let paying = $state(false);
</script>

<QueryState
	query={detail}
	noun="opening balance"
	notFound="This opening balance is no longer available to you."
>
	{#snippet children(r)}
		{@const status = openingStatusView(r.status)}
		<!-- an on-account receipt is a credit (lane OA): never owed, never due, never paid -->
		{@const owed = r.kind !== 'on_account' && r.outstanding_paise > 0}
		<DetailPane testId="opening-detail" footer={canRecord && owed ? openingFooter : undefined}>
			{#snippet title()}{r.customer_name || 'Customer'}{/snippet}
			{#snippet meta()}<p>{openingLine(r, 'received')}</p>{/snippet}
			{#snippet badge()}<Badge variant={status.variant}>{status.label}</Badge>{/snippet}

			<OpeningBillGaps
				kind="opening_receivable"
				gaps={r.missing_fields}
				party={r.customer_name || 'The customer'}
				fill={canFill
					? {
							send: (bill_number) => fill.mutateAsync({ id: r.id, req: { bill_number } }),
							reset: () => fill.reset()
						}
					: undefined}
			/>

			<DescriptionList
				items={[
					{ label: 'Due', value: owed ? `${formatDate(r.due_on)} · ${dueDistance(r)}` : null },
					...openingFacts(r)
				]}
			/>

			<LinkedRecords
				label="Related records"
				items={session.canAny(P.crmLeadsRead)
					? [
							{
								href: resolve('/(app)/leads/[id=uuid]', { id: r.customer_lead_id }),
								label: r.customer_name || 'Customer',
								app: 'leads' as const
							}
						]
					: []}
			/>
		</DetailPane>

		{#snippet openingFooter()}
			<Button onclick={() => (paying = true)}>Record receipt</Button>
		{/snippet}

		<LazyComponent
			load={loadRecordReceiptSheet}
			when={paying}
			onerror={() => (paying = false)}
			props={{
				open: paying,
				onOpenChange: (o: boolean) => (paying = o),
				customer: { lead_id: r.customer_lead_id, name: r.customer_name },
				prefill: {
					amountPaise: r.outstanding_paise,
					target: { kind: 'opening' as const, id: r.id }
				}
			}}
		/>
	{/snippet}
</QueryState>
