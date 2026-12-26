<script lang="ts">
	/**
	 * Write off part or all of an order's unpaid balance (a short payment, a round-off, a customer who stopped paying).
	 * A write-off is a settlement voucher, never a GST credit note. Within your own limit it posts at once; above it,
	 * it goes to someone whose limit covers it and posts when they approve. Never more than the customer still owes.
	 */
	import { createCommandSubmit } from '#lib/api/command-submit.ts';
	import { FormSheet, NumberInput, TextareaField } from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { formatMoney } from '#lib/utils/format.ts';
	import { paiseToRupees, rupeesToPaise } from '#lib/utils/money.ts';
	import { postWriteOffMutation } from '../queries';
	import { writeOffFormSchema } from '../schemas';

	type Props = {
		orderId: string;
		/** what the customer still owes, which pre-fills the amount */
		outstandingPaise: number;
		open: boolean;
		onOpenChange: (open: boolean) => void;
	};
	let { orderId, outstandingPaise, open = $bindable(false), onOpenChange }: Props = $props();

	const mutation = postWriteOffMutation();
	useResetOnChange(() => open, mutation);
	const submit = createCommandSubmit(mutation, () => open);
</script>

<FormSheet
	bind:open
	{onOpenChange}
	title="Write off balance"
	description={`The customer owes ${formatMoney(outstandingPaise)}. Within your limit it posts now; above it, it goes for approval and posts when approved.`}
	submitLabel="Write off"
	schema={writeOffFormSchema}
	initial={() => ({ amount_rupees: paiseToRupees(outstandingPaise), reason: '' })}
	onSubmit={(v) =>
		submit({
			id: orderId,
			req: { amount_paise: rupeesToPaise(v.amount_rupees), reason: v.reason }
		})}
	formId="write-off-form"
	validateOn="blur"
>
	{#snippet fields(form)}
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
			label="Reason"
			name="reason"
			maxlength={1000}
			bind:value={form.values.reason}
			error={form.errors.reason}
		/>
	{/snippet}
</FormSheet>
