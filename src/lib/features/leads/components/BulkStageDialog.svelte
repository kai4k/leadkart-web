<script lang="ts">
	/**
	 * Move the ticked leads to one stage. A lost stage asks why (Go refuses it without a reason); a lead that cannot
	 * make the move (a backtrack, already won or lost) is skipped and stays ticked, the rest change. The stage starts
	 * empty: a stage nobody chose is not sent.
	 */
	import { Select, TextareaField } from '#lib/components/form/index.ts';
	import type { CommandIds } from '#lib/utils/command-ids.ts';
	import { plural } from '#lib/utils/format.ts';
	import { bulkStageMutation } from '../queries';
	import { bulkStageSchema, type BulkChangeResult } from '../schemas';
	import { STAGE_LABEL } from '../view-models';
	import BulkChangeDialog from './BulkChangeDialog.svelte';

	type Props = {
		ids: readonly string[];
		commandIds: CommandIds;
		open: boolean;
		onOpenChange: (open: boolean) => void;
		onDone: (result: BulkChangeResult) => void;
	};
	let { ids, commandIds, open = $bindable(false), onOpenChange, onDone }: Props = $props();

	const mutation = bulkStageMutation();
	// a lead becomes merged by merging it, never by setting its stage
	const options = Object.entries(STAGE_LABEL)
		.filter(([value]) => value !== 'merged')
		.map(([value, label]) => ({ value, label }));
</script>

<BulkChangeDialog
	bind:open
	{onOpenChange}
	{onDone}
	{ids}
	{commandIds}
	{mutation}
	title="Change stage"
	description={`Move ${plural(ids.length, 'lead', 'leads')} to one stage. A lead that cannot make the move is skipped.`}
	submitLabel="Change stage"
	schema={bulkStageSchema}
	initial={() => ({ stage: '', lost_reason: '' })}
	request={(v, leadIds) => ({
		lead_ids: [...leadIds],
		stage: v.stage,
		...(v.stage === 'lost' ? { lost_reason: v.lost_reason } : {})
	})}
	formId="bulk-stage-form"
>
	{#snippet fields(form)}
		<Select
			label="Stage"
			name="stage"
			bind:value={form.values.stage}
			{options}
			placeholder="Choose a stage"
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
</BulkChangeDialog>
