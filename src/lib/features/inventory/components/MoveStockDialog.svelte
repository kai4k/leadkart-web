<script lang="ts">
	/**
	 * Change the stock of one batch: stock in or out, correct the count up or down, hold some back, release it, write it off,
	 * or move it to the right batch. Only holding back and releasing are saved here; the rest is asked for, and a second
	 * person approves it in Approvals.
	 * Every change is a line in the batch's ledger, with its reason, and cannot be edited afterwards. The kinds
	 * offered follow what the batch holds; Go still decides (409 when the batch changed under the screen).
	 */
	import { createCommandSubmit } from '#lib/api/command-submit.ts';
	import {
		FormDialog,
		NumberInput,
		Select,
		TextareaField,
		TextField
	} from '#lib/components/form/index.ts';
	import MissingFieldNote, { saidByNote } from '#lib/components/feedback/MissingFieldNote.svelte';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import OpeningStockPending from './OpeningStockPending.svelte';
	import { allBatchesQuery, logMovementMutation, requestStockChangeMutation } from '../queries';
	import { logMovementFormSchema, type Batch } from '../schemas';
	import {
		batchName,
		logMovementBody,
		movementOptions,
		needsApproval,
		stockChangeBody
	} from '../view-models';

	type Props = { open: boolean; onOpenChange: (open: boolean) => void; batch: Batch };
	let { open = $bindable(false), onOpenChange, batch }: Props = $props();

	const log = logMovementMutation();
	const ask = requestStockChangeMutation();
	const submitMove = createCommandSubmit(log, () => open);
	const submitAsk = createCommandSubmit(ask, () => open);
	const options = $derived(movementOptions(batch));
	// the kind picked, for the footer's button: the form lives inside the dialog
	let picked = $state('');
	useResetOnChange(() => open, log, ask, { reset: () => (picked = '') });
	const batches = allBatchesQuery(
		() => batch.product_id,
		() => open && picked === 'rebatch'
	);
	const targets = $derived(
		(batches.data?.items ?? [])
			.filter((b) => b.id !== batch.id)
			.map((b) => ({ value: b.id, label: batchName(b) }))
	);
	const asks = $derived(needsApproval(picked || (options[0]?.value ?? '')));
	const DIRECTION_OPTIONS = [
		{ value: 'up', label: 'Up: more than the system shows' },
		{ value: 'down', label: 'Down: fewer than the system shows' }
	];
</script>

<FormDialog
	bind:open
	{onOpenChange}
	title="Change the stock of batch {batchName(batch)}"
	description="Each change is kept in the batch's ledger with its reason. It cannot be edited afterwards."
	submitLabel={asks ? 'Ask for approval' : 'Save change'}
	schema={logMovementFormSchema}
	initial={() => ({
		type: options[0]?.value ?? 'inbound',
		direction: undefined,
		target_batch_id: undefined,
		quantity: 0,
		reason: '',
		source_reference: ''
	})}
	onSubmit={async (values) => {
		if (needsApproval(values.type)) {
			await submitAsk({ body: stockChangeBody(batch.id, values.type, values) });
			return;
		}
		await submitMove({
			productId: batch.product_id,
			batchId: batch.id,
			body: logMovementBody(values)
		});
	}}
	says={saidByNote}
	formId="move-stock-form"
	validateOn="blur"
	errorLines={{ 404: 'This batch is no longer available to you.' }}
>
	{#snippet fields(form)}
		{@const chosen = options.find((o) => o.value === form.values.type)}
		<OpeningStockPending value={batch.opening_stock_pending} />
		<!-- stock out of a batch without its number is refused (422 missing_field): the note names what to fill -->
		<MissingFieldNote
			error={log.error ?? ask.error}
			caps={session.capabilities}
			inTenantContext={session.inTenantContext}
		/>
		<Select
			label="What happened"
			name="type"
			bind:value={
				() => form.values.type as string,
				(v) => {
					form.values.type = v as typeof form.values.type;
					picked = v;
				}
			}
			{options}
			error={form.errors.type}
			required
		/>
		{#if form.values.type === 'adjustment'}
			<Select
				label="Count moves"
				name="direction"
				bind:value={form.values.direction as string}
				options={DIRECTION_OPTIONS}
				error={form.errors.direction}
				required
			/>
		{/if}
		{#if form.values.type === 'rebatch'}
			<QueryState query={batches} noun="batches">
				{#snippet children()}
					<Select
						label="Right batch"
						name="target_batch_id"
						bind:value={form.values.target_batch_id as string}
						options={targets}
						hint={batches.data?.truncated
							? 'This medicine has more batches than are listed here.'
							: 'Not listed? Add the right batch first.'}
						error={form.errors.target_batch_id}
						required
					/>
				{/snippet}
			</QueryState>
		{/if}
		<NumberInput
			label="Packs"
			name="quantity"
			min={1}
			max={chosen?.max}
			hint={chosen?.max === undefined ? undefined : `Up to ${chosen.max} on this batch.`}
			bind:value={() => form.values.quantity || null, (v) => (form.values.quantity = v ?? 0)}
			error={form.errors.quantity}
			required
		/>
		<TextareaField
			label="Why"
			name="reason"
			singleLine
			rows={2}
			maxlength={500}
			bind:value={form.values.reason}
			error={form.errors.reason}
			required
		/>
		{#if asks}
			<p class="body-sm text-muted-foreground">
				A second person approves this in Approvals. The stock changes then.
			</p>
		{:else}
			<TextField
				label="Reference"
				name="source_reference"
				bind:value={form.values.source_reference}
				error={form.errors.source_reference}
				maxlength={200}
				hint="Optional."
			/>
		{/if}
	{/snippet}
</FormDialog>
