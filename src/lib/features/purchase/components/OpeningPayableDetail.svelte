<script lang="ts">
	/**
	 * What the company owed a supplier at the cut-over to LeadKart (an opening payable, imported from the old books):
	 * one open bill, the ledger difference, or an on-account payment (money the supplier holds: a credit, never due).
	 * It is its own resource (`GET /purchase/opening-payables/{id}`), never a bill. A bill the import landed without
	 * its number names the gap, and whoever imports Open bills adds the number once (lane OA). A credit is set against
	 * the supplier's bills; a bill that owes lists what paid it.
	 */
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import OpeningBillGaps from '#lib/components/feedback/OpeningBillGaps.svelte';
	import { openingLine } from '#lib/components/feedback/opening-words.ts';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { Badge, Button, DescriptionList } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { loadApplyCreditSheet, loadCreditApplications } from '#lib/features/credit/index.ts';
	import { createDialogState } from '#lib/hooks/index.ts';
	import { createCommandSubmit } from '#lib/api/command-submit.ts';
	import {
		cancelOpeningPayableMutation,
		fillOpeningPayableBillNumberMutation,
		openingPayableQuery
	} from '../queries';
	import { openingPayableFacts, openingPayableTone } from '../view-models';
	import ReasonAction from './ReasonAction.svelte';

	let { id }: { id: string } = $props();

	const query = openingPayableQuery(() => id);
	const fill = fillOpeningPayableBillNumberMutation();
	const apply = createDialogState();
	const canFill = $derived(session.canAny(P.purchaseSuppliersImport));
	const mayRecord = $derived(session.canAny(P.purchasePaymentsRecord));
	const mayRead = $derived(session.canAny(P.purchasePaymentsRead));
	const cancelling = createDialogState();
	const cancel = cancelOpeningPayableMutation();
	const submitCancel = createCommandSubmit(cancel, () => cancelling.open);
</script>

<QueryState
	{query}
	noun="opening balance"
	notFound="This opening balance is no longer available to you."
>
	{#snippet children(p)}
		{@const tone = openingPayableTone(p)}
		{@const credit = -p.outstanding_paise}
		{@const isCredit = p.open_paise < 0}
		{@const cancelled = Boolean(p.cancelled_at)}
		<!-- only an entry no money has moved on can be cancelled (Go refuses the rest) -->
		{@const cancellable = canFill && !cancelled && p.paid_paise === 0 && p.applied_paise === 0}
		<DetailPane
			testId="opening-payable-detail"
			footer={(mayRecord && credit > 0) || cancellable ? openingFooter : undefined}
		>
			{#snippet title()}{p.supplier_name || 'Supplier'}{/snippet}
			{#snippet meta()}<p>{openingLine(p, 'paid')}</p>{/snippet}
			{#snippet badge()}<Badge variant={tone.variant}>{tone.label}</Badge>{/snippet}

			<OpeningBillGaps
				kind="opening_payable"
				gaps={p.missing_fields}
				party={p.supplier_name || 'The supplier'}
				fill={canFill && !cancelled
					? {
							send: (bill_number) => fill.mutateAsync({ id: p.id, body: { bill_number } }),
							reset: () => fill.reset()
						}
					: undefined}
			/>
			<DescriptionList
				items={[
					...openingPayableFacts(p),
					...(cancelled ? [{ label: 'Cancelled because', value: p.cancel_reason }] : [])
				]}
			/>

			{#if mayRead}
				<LazyComponent
					load={loadCreditApplications}
					props={isCredit
						? {
								side: 'supplier' as const,
								filter: { source_id: p.id },
								heading: 'Set against',
								emptyText: 'None of this credit is set against a bill yet.',
								canUndo: mayRecord
							}
						: {
								side: 'supplier' as const,
								filter: { target_id: p.id },
								heading: 'Paid by',
								emptyText: 'No payment or credit is set against this bill yet.',
								canUndo: mayRecord
							}}
				/>
			{/if}
		</DetailPane>

		{#snippet openingFooter()}
			{#if cancellable}
				<Button variant="secondary" onclick={() => cancelling.show()}>
					Cancel opening balance
				</Button>
			{/if}
			{#if mayRecord && credit > 0}
				<Button onclick={() => apply.show()}>Apply credit</Button>
			{/if}
		{/snippet}

		<ReasonAction
			open={cancelling.open}
			onOpenChange={cancelling.onOpenChange}
			title="Cancel this opening balance?"
			description="For one imported wrong. Nothing will be owed on it, and its bill number can be imported again. This cannot be undone."
			confirmLabel="Cancel balance"
			conflict="Money has already moved on this balance, so it cannot be cancelled."
			onConfirm={async (reason) => {
				await submitCancel({ id: p.id, reason });
			}}
		/>

		<LazyComponent
			load={loadApplyCreditSheet}
			when={apply.open}
			onerror={() => (apply.open = false)}
			props={{
				side: 'supplier' as const,
				open: apply.open,
				onOpenChange: apply.onOpenChange,
				party: { id: p.supplier_id, name: p.supplier_name },
				source: { kind: 'opening', id: p.id, number: p.number, availablePaise: credit }
			}}
		/>
	{/snippet}
</QueryState>
