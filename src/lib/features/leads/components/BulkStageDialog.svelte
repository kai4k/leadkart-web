<script lang="ts">
	/**
	 * Move the ticked leads to one stage. A lost stage asks why (Go refuses it without a reason); a lead that cannot
	 * make the move (a backtrack, already won or lost) is skipped and stays ticked, the rest change.
	 */
	import { FormDialog, Select, TextareaField } from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { plural } from '#lib/utils/format.ts';
	import { bulkStageMutation } from '../queries';
	import { bulkStageSchema, type BulkChangeResult } from '../schemas';
	import { STAGE_LABEL } from '../view-models';

	type Props = {
		ids: readonly string[];
		open: boolean;
		onOpenChange: (open: boolean) => void;
		onDone: (result: BulkChangeResult) => void;
	};
	let { ids, open = $bindable(false), onOpenChange, onDone }: Props = $props();

	const mutation = bulkStageMutation();
	useResetOnChange(() => open, mutation);
	// one command id per opening: sending the same dialog again after a lost answer changes nothing twice
	let commandId = $state(crypto.randomUUID());
	$effect(() => {
		if (open) commandId = crypto.randomUUID();
	});
	const options = Object.entries(STAGE_LABEL).map(([value, label]) => ({ value, label }));
</script>

<FormDialog
	bind:open
	{onOpenChange}
	title="Change stage"
	description={`Move ${plural(ids.length, 'lead', 'leads')} to one stage. A lead that cannot make the move is skipped.`}
	submitLabel="Change stage"
	schema={bulkStageSchema}
	initial={() => ({ stage: 'contacted' as const, lost_reason: '' })}
	onSubmit={async (v) => {
		const result = await mutation.mutateAsync({
			req: {
				lead_ids: [...ids],
				stage: v.stage,
				...(v.stage === 'lost' ? { lost_reason: v.lost_reason } : {})
			},
			commandId
		});
		onDone(result);
	}}
	formId="bulk-stage-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<Select
			label="Stage"
			name="stage"
			bind:value={form.values.stage}
			{options}
			required
			error={form.errors.stage}
		/>
		{#if form.values.stage === 'lost'}
			<TextareaField
				label="Why were they lost?"
				name="lost_reason"
				maxlength={500}
				required
				bind:value={() => form.values.lost_reason ?? '', (v) => (form.values.lost_reason = v)}
				error={form.errors.lost_reason}
			/>
		{/if}
	{/snippet}
</FormDialog>
