<script lang="ts">
	/**
	 * One packing material: what is in stock, its details and every movement (goods in, sent to and back from a job
	 * worker, counted adjustments), newest first. A stock count that differs from the book is put right with an
	 * adjustment and a reason, never by editing a number: the movement is kept.
	 */
	import { createCommandSubmit } from '#lib/api/command-submit.ts';
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import PagedList from '#lib/components/data/PagedList.svelte';
	import {
		Badge,
		Button,
		DescriptionList,
		type DescriptionItem
	} from '#lib/components/ui/index.ts';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { FormDialog, NumberInput, TextField } from '#lib/components/form/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { createDialogState } from '#lib/hooks/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { formatBps, formatDate, formatDateTime } from '#lib/utils/format.ts';
	import {
		adjustMaterialMutation,
		materialMovements,
		materialQuery,
		setMaterialActiveMutation
	} from '../queries';
	import { adjustmentFormSchema, type Material } from '../schemas';
	import { activeTone, MOVEMENT_LABEL, toAdjustBody } from '../view-models';

	let { id }: { id: string } = $props();

	const query = materialQuery(() => id);
	const movements = materialMovements(() => id);
	const setActive = setMaterialActiveMutation();
	const adjust = adjustMaterialMutation();
	const edit = createDialogState();
	const adjusting = createDialogState();
	useResetOnChange(() => adjusting.open, adjust);
	const submit = createCommandSubmit(adjust, () => adjusting.open);
	const mayManage = $derived(session.canAny(P.purchaseMaterialsManage));

	const facts = (m: Material): DescriptionItem[] => [
		{ label: 'In stock', value: `${m.quantity_on_hand.toLocaleString('en-IN')} ${m.unit}` },
		{ label: 'Reorder level', value: m.reorder_level ? `${m.reorder_level} ${m.unit}` : 'Not set' },
		{ label: 'HSN', value: m.hsn, mono: true },
		{ label: 'GST rate', value: formatBps(m.gst_rate_bps) }
	];
</script>

<QueryState
	{query}
	noun="packing material"
	notFound="This packing material doesn't exist or you don't have access."
>
	{#snippet children(m)}
		{@const tone = activeTone(m.is_active)}
		<DetailPane testId="material-detail" footer={mayManage ? materialFooter : undefined}>
			{#snippet title()}{m.name}{/snippet}
			{#snippet meta()}<p>Packing material · added {formatDate(m.created_at)}</p>{/snippet}
			{#snippet badge()}<Badge variant={tone.variant}>{tone.label}</Badge>{/snippet}

			<DescriptionList items={facts(m)} />

			<section class="stack stack-tight" aria-label="Movements">
				<h3 class="h6">Movements</h3>
				<PagedList
					list={movements}
					noun="movements"
					empty={{
						title: 'No movements yet',
						description: 'Goods in, job work and adjustments appear here.'
					}}
					rowKey={(x) => x.id}
				>
					{#snippet row(x)}
						<div class="flex items-baseline justify-between gap-3 py-2 text-sm">
							<span class="min-w-0 truncate">
								{MOVEMENT_LABEL[x.kind] ?? x.kind}{x.reference ? ` · ${x.reference}` : ''}
							</span>
							<span class="text-muted-foreground text-meta shrink-0">
								{formatDateTime(x.occurred_at)}
							</span>
							<span class="shrink-0 tabular-nums">
								{x.quantity > 0 ? '+' : ''}{x.quantity} → {x.on_hand_after}
							</span>
						</div>
					{/snippet}
				</PagedList>
			</section>
		</DetailPane>

		{#snippet materialFooter()}
			<Button
				variant="ghost"
				loading={setActive.isPending}
				onclick={() => setActive.mutate({ id, active: !m.is_active })}
			>
				{m.is_active ? 'Make inactive' : 'Make active'}
			</Button>
			<span class="flex gap-2">
				<Button variant="secondary" onclick={() => edit.show()}>Change</Button>
				<Button onclick={() => adjusting.show()}>Adjust stock</Button>
			</span>
		{/snippet}

		<LazyComponent
			load={() => import('./MaterialFormSheet.svelte')}
			when={edit.open}
			onerror={() => (edit.open = false)}
			props={{ open: edit.open, onOpenChange: edit.onOpenChange, material: m }}
		/>
	{/snippet}
</QueryState>

<FormDialog
	bind:open={adjusting.open}
	onOpenChange={adjusting.onOpenChange}
	title="Adjust stock"
	description="Add or remove units after a count. Use a minus sign to remove. The reason is kept with the movement."
	submitLabel="Adjust stock"
	schema={adjustmentFormSchema}
	initial={() => ({ delta: 0, reason: '' })}
	onSubmit={async (v) => {
		await submit({ id, body: toAdjustBody(v) });
	}}
	formId="material-adjust-form"
	errorLines={{ 409: 'The stock cannot go below zero.' }}
>
	{#snippet fields(form)}
		<NumberInput
			label="Change in quantity"
			name="delta"
			min={-100_000_000}
			bind:value={() => form.values.delta || null, (v) => (form.values.delta = v ?? 0)}
			required
			error={form.errors.delta}
		/>
		<TextField
			label="Reason"
			name="reason"
			maxlength={200}
			bind:value={form.values.reason}
			error={form.errors.reason}
		/>
	{/snippet}
</FormDialog>
