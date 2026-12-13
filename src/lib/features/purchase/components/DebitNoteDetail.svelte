<script lang="ts">
	/**
	 * One return to a supplier (a debit note): what went back and why, the value, and the supplier's own credit note once
	 * they send it. Until the supplier credits it, the return is awaiting credit; the payable already fell when it was issued.
	 * A return is a saga (X4E-5): it reads Pending until Stock sends the goods back, then Issued or Failed (final: its
	 * reason is shown and the bill is restored); a stalled one offers Try again.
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
	import SettlingTray from '#lib/components/feedback/SettlingTray.svelte';
	import { codeCopy } from '#lib/api/code-copy.ts';
	import { FormDialog, TextField } from '#lib/components/form/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { createDialogState } from '#lib/hooks/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { formatDate, formatDateTime, formatMoney } from '#lib/utils/format.ts';
	import { debitNoteQuery, recordCreditNoteMutation, retryDebitNoteMutation } from '../queries';
	import { creditNoteFormSchema, type DebitNote } from '../schemas';
	import {
		canRetrySettling,
		creditTone,
		debitNoteFailure,
		debitNoteStatus,
		RETURN_REASON_LABEL
	} from '../view-models';
	import LinesTable from '#lib/components/data/LinesTable.svelte';

	let { id }: { id: string } = $props();

	const query = debitNoteQuery(() => id);
	const credit = recordCreditNoteMutation();
	const dialog = createDialogState();
	useResetOnChange(() => dialog.open, credit);
	const mayManage = $derived(session.canAny(P.purchaseBillsManage));
	const again = retryDebitNoteMutation();

	// Try again: the same request, to Inventory, under the same id; a refusal is said in the tray
	async function tryAgain() {
		try {
			await again.mutateAsync({ id });
		} catch {
			/* said in the tray */
		}
	}

	/** Why Stock did not send the goods back, in a sentence: the code's words, the line of the batch it refused, and when. */
	function failureText(n: DebitNote): string | null {
		const f = debitNoteFailure(n);
		if (!f) return null;
		const item = f.batchId ? n.lines.find((l) => l.batch_id === f.batchId)?.description : undefined;
		return [
			item ? `${item}:` : '',
			codeCopy(f.code) ?? 'Stock could not send these goods back.',
			`(${formatDateTime(f.at)})`
		]
			.filter(Boolean)
			.join(' ');
	}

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
		{@const status = debitNoteStatus(n.status)}
		{@const mayCredit = mayManage && n.status === 'issued' && !n.supplier_credit_ref}
		{@const retry = mayManage && canRetrySettling(n)}
		<DetailPane testId="debit-note-detail" footer={mayCredit || retry ? noteFooter : undefined}>
			{#snippet title()}{n.number} · {n.supplier_name}{/snippet}
			{#snippet meta()}<p>Return to supplier · {formatDate(n.created_at)}</p>{/snippet}
			{#snippet badge()}
				<Badge variant={status.variant} data-testid="debit-note-status">{status.label}</Badge>
				{#if n.status === 'issued'}
					{@const credit = creditTone(n)}
					<Badge variant={credit.variant}>{credit.label}</Badge>
				{/if}
			{/snippet}

			<SettlingTray
				testId="debit-note"
				failure={failureText(n)}
				moving={n.status === 'pending'}
				stalled={n.stalled}
				canRetry={retry}
				waiting="The goods go back once the return is confirmed."
				error={again.error}
				errorFallback="The return could not be sent again. Try again."
			/>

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
			{#if retry}
				<Button loading={again.isPending} onclick={tryAgain}>Try again</Button>
			{:else}
				<Button onclick={() => dialog.show()}>Record supplier's credit note</Button>
			{/if}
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
