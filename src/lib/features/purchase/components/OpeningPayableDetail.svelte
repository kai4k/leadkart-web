<script lang="ts">
	/**
	 * What the company owed a supplier at the cut-over to LeadKart (an opening payable, imported from the old books):
	 * one open bill, the ledger difference, or an on-account payment (money the supplier holds: a credit, never due).
	 * It is its own resource (`GET /purchase/opening-payables/{id}`), never a bill. A bill the import landed without
	 * its number names the gap, and whoever imports Open bills adds the number once (lane OA).
	 */
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import BillNumberDialog from '#lib/components/form/BillNumberDialog.svelte';
	import MissingFieldsTray from '#lib/components/feedback/MissingFieldsTray.svelte';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { Badge, Button, DescriptionList } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { formatDate } from '#lib/utils/format.ts';
	import { fillOpeningPayableBillNumberMutation, openingPayableQuery } from '../queries';
	import { openingPayableFacts, openingPayableTone } from '../view-models';

	let { id }: { id: string } = $props();

	const query = openingPayableQuery(() => id);
	const fill = fillOpeningPayableBillNumberMutation();
	const canFill = $derived(session.canAny(P.purchaseSuppliersImport));
	let numbering = $state(false);
</script>

<QueryState
	{query}
	noun="opening balance"
	notFound="This opening balance is no longer available to you."
>
	{#snippet children(p)}
		{@const tone = openingPayableTone(p)}
		{@const numberless = p.missing_fields.some((g) => g.field === 'bill_number')}
		<DetailPane testId="opening-payable-detail">
			{#snippet title()}{p.supplier_name || 'Supplier'}{/snippet}
			{#snippet meta()}<p>
					{p.number} · from the old books, billed {formatDate(p.bill_date)}
				</p>{/snippet}
			{#snippet badge()}<Badge variant={tone.variant}>{tone.label}</Badge>{/snippet}

			<MissingFieldsTray
				kind="opening_payable"
				gaps={p.missing_fields}
				children={canFill && numberless ? addNumber : undefined}
			/>
			<DescriptionList items={openingPayableFacts(p)} />
		</DetailPane>

		{#snippet addNumber()}
			<Button variant="secondary" size="sm" onclick={() => (numbering = true)}>
				Add bill number
			</Button>
		{/snippet}

		<BillNumberDialog
			open={numbering}
			onOpenChange={(o) => (numbering = o)}
			party={p.supplier_name || 'The supplier'}
			onSubmit={(bill_number) => fill.mutateAsync({ id: p.id, body: { bill_number } })}
		/>
	{/snippet}
</QueryState>
