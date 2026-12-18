<script lang="ts">
	/**
	 * Dismiss a failed step of a cancelled receipt's order: the order stays as it is and the reason (10 to 500
	 * characters, as Go takes it) is kept for the record. A press sent again after a lost answer carries the same
	 * command id.
	 */
	import { FormDialog, TextareaField } from '#lib/components/form/index.ts';
	import { DISMISS_REASON_MAX, dismissOrderEffectMutation } from '#lib/features/credit/index.ts';
	import { createCommandIds } from '#lib/utils/command-id.ts';
	import { dismissEffectFormSchema } from '../schemas';

	type Props = { receiptId: string; open: boolean; onOpenChange: (open: boolean) => void };
	let { receiptId, open = $bindable(false), onOpenChange }: Props = $props();

	const dismiss = dismissOrderEffectMutation();
	const ids = createCommandIds();
</script>

<FormDialog
	bind:open
	{onOpenChange}
	title="Dismiss this step"
	description="The order stays as it is. Say why, for the record."
	submitLabel="Dismiss"
	schema={dismissEffectFormSchema}
	initial={() => ({ reason: '' })}
	formId="dismiss-effect-form"
	errorLines={{
		403: 'You cannot dismiss this step.',
		404: 'This receipt is no longer available to you.'
	}}
	onSubmit={async (v) => {
		const req = { id: receiptId, reason: v.reason.trim() };
		await dismiss.mutateAsync({ ...req, commandId: ids.idFor(req) });
		ids.settled();
	}}
>
	{#snippet fields(form)}
		<TextareaField
			label="Why is it dismissed?"
			name="reason"
			required
			maxlength={DISMISS_REASON_MAX}
			bind:value={form.values.reason}
			error={form.errors.reason}
		/>
	{/snippet}
</FormDialog>
