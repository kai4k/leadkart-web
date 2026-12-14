<script lang="ts">
	/**
	 * What the company owed a supplier at the cut-over to LeadKart (an opening payable, imported from the old books):
	 * one open bill, the ledger difference, or an on-account payment (money the supplier holds: a credit, never due).
	 * It is its own resource (`GET /purchase/opening-payables/{id}`), never a bill. A bill the import landed without
	 * its number names the gap, and whoever imports Open bills adds the number once (lane OA).
	 */
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import OpeningBillGaps from '#lib/components/feedback/OpeningBillGaps.svelte';
	import { openingLine } from '#lib/components/feedback/opening-words.ts';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { Badge, DescriptionList } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { fillOpeningPayableBillNumberMutation, openingPayableQuery } from '../queries';
	import { openingPayableFacts, openingPayableTone } from '../view-models';

	let { id }: { id: string } = $props();

	const query = openingPayableQuery(() => id);
	const fill = fillOpeningPayableBillNumberMutation();
	const canFill = $derived(session.canAny(P.purchaseSuppliersImport));
</script>

<QueryState
	{query}
	noun="opening balance"
	notFound="This opening balance is no longer available to you."
>
	{#snippet children(p)}
		{@const tone = openingPayableTone(p)}
		<DetailPane testId="opening-payable-detail">
			{#snippet title()}{p.supplier_name || 'Supplier'}{/snippet}
			{#snippet meta()}<p>{openingLine(p, 'paid')}</p>{/snippet}
			{#snippet badge()}<Badge variant={tone.variant}>{tone.label}</Badge>{/snippet}

			<OpeningBillGaps
				kind="opening_payable"
				gaps={p.missing_fields}
				party={p.supplier_name || 'The supplier'}
				fill={canFill
					? {
							send: (bill_number) => fill.mutateAsync({ id: p.id, body: { bill_number } }),
							reset: () => fill.reset()
						}
					: undefined}
			/>
			<DescriptionList items={openingPayableFacts(p)} />
		</DetailPane>
	{/snippet}
</QueryState>
