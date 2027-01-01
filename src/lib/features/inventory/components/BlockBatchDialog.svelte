<script lang="ts">
	/**
	 * Block (recall) a batch, or unblock one (`POST /inventory/batches/{batchId}/block|unblock`). A blocked batch is not
	 * reserved, shipped or released from quarantine until it is unblocked. The reason goes to the audit log.
	 */
	import { FormDialog, TextareaField } from '#lib/components/form/index.ts';
	import { createCommandSubmit } from '#lib/api/command-submit.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { blockBatchMutation } from '../queries';
	import { blockBatchFormSchema, type Batch } from '../schemas';
	import { batchName } from '../view-models';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		productId: string;
		batch: Batch;
	};
	let { open = $bindable(false), onOpenChange, productId, batch }: Props = $props();

	const change = blockBatchMutation();
	const submit = createCommandSubmit(change, () => open);
	useResetOnChange(() => open, change);
	// what the dialog was opened to do; the batch re-read after saving does not flip it while it closes
	const unblocking = $derived(batch.blocked);
</script>

<FormDialog
	bind:open
	{onOpenChange}
	title="{unblocking ? 'Unblock' : 'Block'} batch {batchName(batch)}"
	description={unblocking
		? 'It can be sold and dispatched again.'
		: 'No unit of it, held ones included, is sold or dispatched until it is unblocked.'}
	submitLabel={unblocking ? 'Unblock batch' : 'Block batch'}
	submitVariant={unblocking ? 'primary' : 'destructive'}
	schema={blockBatchFormSchema}
	initial={() => ({ reason: '' })}
	onSubmit={async ({ reason }) => {
		await submit({
			productId,
			batchId: batch.id,
			change: unblocking ? 'unblock' : 'block',
			reason
		});
	}}
	formId="batch-block-form"
	errorLines={{ 404: 'This batch is no longer available to you.' }}
>
	{#snippet fields(form)}
		<TextareaField
			label="Reason"
			name="reason"
			bind:value={form.values.reason}
			error={form.errors.reason}
			maxlength={500}
			rows={2}
			required
		/>
	{/snippet}
</FormDialog>
