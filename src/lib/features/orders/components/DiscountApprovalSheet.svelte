<script lang="ts">
	/**
	 * Ask someone above you to approve a quotation's discount that is above your own limit. Any member above you in
	 * the reporting chain whose limit covers it may decide; the nearest one is told. Go ties the approval to this
	 * revision: revising the quote again needs a new one.
	 */
	import { FormSheet, TextareaField } from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { requestDiscountApprovalMutation } from '../queries';
	import { discountApprovalFormSchema, type QuotationDiscount } from '../schemas';
	import { formatBps } from '#lib/utils/format.ts';

	type Props = {
		quotationId: string;
		discount: QuotationDiscount;
		open: boolean;
		onOpenChange: (open: boolean) => void;
	};
	let { quotationId, discount, open = $bindable(false), onOpenChange }: Props = $props();

	const mutation = requestDiscountApprovalMutation();
	useResetOnChange(() => open, mutation);
</script>

<FormSheet
	bind:open
	{onOpenChange}
	title="Ask for approval"
	description={`${formatBps(discount.bps)} is above your ${formatBps(discount.limit_bps)} limit. Say why the customer should get it.`}
	submitLabel="Send for approval"
	schema={discountApprovalFormSchema}
	initial={() => ({ reason: '' })}
	onSubmit={(v) => mutation.mutateAsync({ id: quotationId, reason: v.reason })}
	formId="discount-approval-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<TextareaField
			label="Reason"
			name="reason"
			maxlength={1000}
			bind:value={form.values.reason}
			error={form.errors.reason}
		/>
	{/snippet}
</FormSheet>
