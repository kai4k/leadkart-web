<script lang="ts">
	/**
	 * One return to a supplier (a debit note): what went back and why, the value, and the supplier's own credit note once
	 * they send it. Until the supplier credits it, the return is awaiting credit; the payable already fell when it was issued.
	 */
	import { resolve } from '$app/paths';
	import { onField } from '#lib/api/on-field.ts';
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import LinkedRecords from '#lib/components/data/LinkedRecords.svelte';
	import {
		Badge,
		Button,
		DescriptionList,
		type DescriptionItem
	} from '#lib/components/ui/index.ts';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { FormDialog, TextField } from '#lib/components/form/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { createDialogState } from '#lib/hooks/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { formatDate, formatMoney } from '#lib/utils/format.ts';
	import { debitNoteQuery, recordCreditNoteMutation } from '../queries';
	import { creditNoteFormSchema, type DebitNote } from '../schemas';
	import { RETURN_REASON_LABEL } from '../view-models';
	import LinesTable from '#lib/components/data/LinesTable.svelte';

	let { id }: { id: string } = $props();

	const query = debitNoteQuery(() => id);
	const credit = recordCreditNoteMutation();
	const dialog = createDialogState();
	useResetOnChange(() => dialog.open, credit);
	const mayManage = $derived(session.canAny(P.purchaseBillsManage));

	const facts = (n: DebitNote): DescriptionItem[] => [
		{ label: 'Supplier', value: n.supplier_name },
		{ label: 'Reason', value: RETURN_REASON_LABEL[n.reason] ?? n.reason },
		{ label: 'Value', value: formatMoney(n.amount_paise) },
		{
			label: "Supplier's credit note",
			value: n.supplier_credit_ref || 'Not received yet',
			mono: Boolean(n.supplier_credit_ref)
		}
	];
	const linked = (n: DebitNote) =>
		n.bill_id
			? [
					{
						href: resolve('/(app)/purchase/bills/[[id=uuid]]', { id: n.bill_id }),
						label: 'The bill it came on',
						app: 'purchase' as const
					}
				]
			: [];
</script>

<QueryState {query} noun="return" notFound="This return doesn't exist or you don't have access.">
	{#snippet children(n)}
		<DetailPane
			testId="debit-note-detail"
			footer={mayManage && !n.supplier_credit_ref ? noteFooter : undefined}
		>
			{#snippet title()}{n.number} · {n.supplier_name}{/snippet}
			{#snippet meta()}<p>Return to supplier · {formatDate(n.created_at)}</p>{/snippet}
			{#snippet badge()}
				<Badge variant={n.supplier_credit_ref ? 'success' : 'warning'}>
					{n.supplier_credit_ref ? 'Credited' : 'Awaiting credit'}
				</Badge>
			{/snippet}

			<DescriptionList items={facts(n)} />
			<LinesTable
				heading="Goods returned"
				testId="debit-note-lines-table"
				columns={[
					{ label: 'Item' },
					{ label: 'Qty', figure: true },
					{ label: 'Rate', figure: true }
				]}
				rows={n.lines.map((l) => [l.description || 'Item', l.qty, formatMoney(l.rate_paise)])}
			/>
			<LinkedRecords label="Related records" items={linked(n)} />
		</DetailPane>

		{#snippet noteFooter()}
			<Button onclick={() => dialog.show()}>Record supplier's credit note</Button>
		{/snippet}
	{/snippet}
</QueryState>

<FormDialog
	bind:open={dialog.open}
	onOpenChange={dialog.onOpenChange}
	title="Supplier's credit note"
	description="The number on the credit note the supplier sent for this return."
	submitLabel="Record credit note"
	schema={creditNoteFormSchema}
	initial={() => ({ supplier_credit_ref: '' })}
	onSubmit={async (v) => {
		try {
			await credit.mutateAsync({ id, body: v });
		} catch (e) {
			throw onField(e, { credit_note_recorded: 'supplier_credit_ref' });
		}
	}}
	formId="credit-note-form"
>
	{#snippet fields(form)}
		<TextField
			label="Credit note number"
			name="supplier_credit_ref"
			maxlength={100}
			required
			bind:value={form.values.supplier_credit_ref}
			error={form.errors.supplier_credit_ref}
		/>
	{/snippet}
</FormDialog>
