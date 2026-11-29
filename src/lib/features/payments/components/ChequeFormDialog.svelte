<script lang="ts">
	/**
	 * Log a cheque that pays one invoice. The date is typed or picked (a post-dated cheque is dated in the future), the
	 * amount is typed in rupees. The cheque is allocated to the invoice's order, so the invoice shows the money as
	 * promised until the cheque clears. The amount it pays is capped by what is still owed.
	 */
	import {
		DatePicker,
		FormDialog,
		NumberInput,
		TextareaField,
		TextField
	} from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { paiseToRupees, rupeesToPaise } from '#lib/utils/money.ts';
	import { recordChequeMutation } from '../queries';
	import { chequeFormSchema, type ReceivableDto } from '../schemas';

	type Props = {
		receivable: Pick<ReceivableDto, 'customer_lead_id' | 'order_id' | 'outstanding_paise'>;
		open: boolean;
		onOpenChange: (open: boolean) => void;
	};
	let { receivable, open = $bindable(false), onOpenChange }: Props = $props();

	const record = recordChequeMutation();
	useResetOnChange(() => open, record);
</script>

<FormDialog
	bind:open
	{onOpenChange}
	title="Log a cheque"
	description="A cheque is not money until it clears. It shows on the invoice as promised."
	submitLabel="Log cheque"
	schema={chequeFormSchema}
	initial={() => ({
		number: '',
		drawee_bank: '',
		drawee_ifsc: '',
		drawer_name: '',
		amount_rupees: paiseToRupees(Math.max(receivable.outstanding_paise, 0)),
		cheque_date: '',
		notes: ''
	})}
	onSubmit={async (v) => {
		const paise = rupeesToPaise(v.amount_rupees);
		await record.mutateAsync({
			req: {
				customer_lead_id: receivable.customer_lead_id,
				number: v.number,
				drawee_bank: v.drawee_bank,
				drawee_ifsc: v.drawee_ifsc || undefined,
				drawer_name: v.drawer_name,
				amount_paise: paise,
				cheque_date: v.cheque_date,
				notes: v.notes || undefined,
				allocations: [
					{
						order_id: receivable.order_id,
						amount_paise: Math.min(paise, receivable.outstanding_paise)
					}
				]
			}
		});
	}}
	formId="cheque-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
			<TextField
				label="Cheque number"
				name="number"
				inputmode="numeric"
				maxlength={6}
				required
				bind:value={() => form.values.number ?? '', (v) => (form.values.number = v)}
				error={form.errors.number}
			/>
			<DatePicker
				label="Cheque date"
				hint="A date ahead is a post-dated cheque."
				required
				valueString={form.values.cheque_date ?? ''}
				onValueStringChange={(v) => (form.values.cheque_date = v)}
				error={form.errors.cheque_date}
			/>
		</div>
		<TextField
			label="Bank"
			name="drawee_bank"
			maxlength={100}
			required
			bind:value={() => form.values.drawee_bank ?? '', (v) => (form.values.drawee_bank = v)}
			error={form.errors.drawee_bank}
		/>
		<TextField
			label="IFSC (optional)"
			name="drawee_ifsc"
			maxlength={11}
			bind:value={
				() => form.values.drawee_ifsc ?? '', (v) => (form.values.drawee_ifsc = v.toUpperCase())
			}
			error={form.errors.drawee_ifsc}
		/>
		<TextField
			label="Drawn by"
			name="drawer_name"
			maxlength={150}
			required
			bind:value={() => form.values.drawer_name ?? '', (v) => (form.values.drawer_name = v)}
			error={form.errors.drawer_name}
		/>
		<NumberInput
			label="Amount"
			name="amount_rupees"
			prefix="₹"
			min={0}
			precision={2}
			bind:value={
				() => form.values.amount_rupees || null, (v) => (form.values.amount_rupees = v ?? 0)
			}
			required
			error={form.errors.amount_rupees}
		/>
		<TextareaField
			label="Notes"
			name="notes"
			maxlength={500}
			bind:value={() => form.values.notes ?? '', (v) => (form.values.notes = v)}
			error={form.errors.notes}
		/>
	{/snippet}
</FormDialog>
