<script lang="ts">
	/** Mint a credit note on an order's invoice. Together the notes may not exceed the invoice total (Go: 422). */
	import { FormDialog, NumberInput, TextareaField } from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { mintCreditNoteMutation } from '../queries';
	import { creditNoteFormSchema } from '../schemas';
	import { rupeesToPaise } from '#lib/utils/money.ts';

	type Props = { orderId: string; open: boolean; onOpenChange: (open: boolean) => void };
	let { orderId, open = $bindable(false), onOpenChange }: Props = $props();

	const mutation = mintCreditNoteMutation();
	useResetOnChange(() => open, mutation);
</script>

<FormDialog
	bind:open
	{onOpenChange}
	title="Issue credit note"
	description="Reduces what the customer owes on the invoice. All notes together cannot exceed the invoice."
	submitLabel="Issue credit note"
	schema={creditNoteFormSchema}
	initial={() => ({ reason: '', amount_rupees: 0 })}
	onSubmit={(v) =>
		mutation.mutateAsync({
			id: orderId,
			req: { reason: v.reason, amount_paise: rupeesToPaise(v.amount_rupees) }
		})}
	formId="credit-note-form"
	validateOn="blur"
	errorLines={{ 422: 'The credit notes on this invoice would add up to more than its total.' }}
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
</FormDialog>
