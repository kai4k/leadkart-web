<script lang="ts">
	/**
	 * Goods returned against an opening bill (PBI-20). The bill came from the old books and has no lines, so each line
	 * names the medicine, the batch (an expired one included), the packs, their condition and the value of one pack
	 * before GST and the GST rate the old bill charged. Go works out the tax, puts saleable packs back into stock and holds the rest.
	 */
	import { createCommandSubmit } from '#lib/api/command-submit.ts';
	import { createQuery } from '@tanstack/svelte-query';
	import { onLines } from '#lib/api/on-field.ts';
	import { queryRoots } from '#lib/api/query-keys.ts';
	import { FormSheet, Select, TextareaField, type LineColumn } from '#lib/components/form/index.ts';
	import LineItemsEditor from '#lib/components/form/LineItemsEditor.svelte';
	import TypeaheadField from '#lib/components/form/TypeaheadField.svelte';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { batchName, createProductPicker, listAllBatches } from '#lib/features/inventory/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { formatDate } from '#lib/utils/format.ts';
	import { GST_SLAB_OPTIONS, slabFromText, type GstSlabBps } from '#lib/utils/gst-slabs.ts';
	import { rupeesToPaise } from '#lib/utils/money.ts';
	import { mintOpeningCreditNoteMutation } from '../queries';
	import { openingReturnFormSchema, type OpeningReturnForm } from '../schemas';

	type Props = {
		id: string;
		billNumber: string;
		open: boolean;
		onOpenChange: (open: boolean) => void;
	};
	let { id, billNumber, open = $bindable(false), onOpenChange }: Props = $props();

	const mutation = mintOpeningCreditNoteMutation();
	useResetOnChange(() => open, mutation);
	const submit = createCommandSubmit(mutation, () => open);

	const picker = createProductPicker();
	let product = $state<{ id: string; name: string } | null>(null);
	const batches = createQuery(() => ({
		queryKey: [...queryRoots.inventory, 'batches-of', product?.id ?? '', 'with-expired'],
		queryFn: ({ signal }) => listAllBatches(product?.id ?? '', { include_expired: true }, signal),
		enabled: product !== null
	}));

	type Line = OpeningReturnForm['lines'][number];
	const columns: LineColumn<Line>[] = [
		{ key: 'qty', label: 'Packs returned', kind: 'integer', min: 1 },
		{
			key: 'condition',
			label: 'Condition',
			kind: 'select',
			options: [
				{ value: 'saleable', label: 'Saleable' },
				{ value: 'expired', label: 'Expired' },
				{ value: 'damaged', label: 'Damaged' }
			]
		},
		{ key: 'unit_value_rupees', label: 'Value of one pack, before GST', kind: 'money' },
		{
			key: 'gst_rate',
			label: 'GST rate on the bill',
			kind: 'select',
			options: [{ value: '', label: 'Choose a rate' }, ...GST_SLAB_OPTIONS]
		}
	];
</script>

<FormSheet
	bind:open
	{onOpenChange}
	size="lg"
	title="Return against bill {billNumber}"
	description="Credits the customer for goods sent back. Saleable packs go back into stock; expired or damaged ones are held."
	submitLabel="Issue credit note"
	schema={openingReturnFormSchema}
	initial={() => ({ reason: '', lines: [] })}
	onSubmit={async (v) => {
		try {
			await submit({
				id,
				req: {
					reason: v.reason,
					lines: v.lines.map((l) => ({
						product_id: l.product_id,
						batch_id: l.batch_id,
						qty: l.qty,
						condition: l.condition,
						unit_taxable_paise: rupeesToPaise(l.unit_value_rupees),
						gst_rate_bps: slabFromText(l.gst_rate) as GstSlabBps
					}))
				}
			});
		} catch (e) {
			throw onLines(e, 'lines');
		}
	}}
	formId="opening-return-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<LineItemsEditor
			bind:lines={form.values.lines}
			{columns}
			label="Lines returned"
			name="lines"
			title={(l) => l.label}
			errors={form.errors}
			testId="return-lines"
		>
			{#snippet adder()}
				<div class="stack stack-tight">
					<TypeaheadField
						{picker}
						label="Medicine returned"
						placeholder="Search by name or SKU"
						onPick={(picked) => {
							const p = picker.hits.find((x) => x.id === picked);
							if (!p) return;
							product = { id: p.id, name: p.name };
							picker.setQuery('');
						}}
					/>
					{#if product}
						<QueryState query={batches} noun="batches">
							{#snippet children()}
								<Select
									label="Batch of {product?.name}"
									placeholder="Choose a batch"
									hint={batches.data?.truncated
										? 'This medicine has more batches than are listed here.'
										: undefined}
									options={(batches.data?.items ?? []).map((b) => ({
										value: b.id,
										label: `${batchName(b)} · exp ${formatDate(b.expiry_date)}`
									}))}
									bind:value={
										() => '',
										(batchId) => {
											const b = batches.data?.items.find((x) => x.id === batchId);
											if (!b || !product) return;
											form.values.lines = [
												...form.values.lines,
												{
													product_id: product.id,
													batch_id: b.id,
													label: `${product.name} · batch ${batchName(b)}`,
													qty: 1,
													condition: 'saleable',
													unit_value_rupees: 0,
													gst_rate: ''
												}
											];
											product = null;
										}
									}
								/>
							{/snippet}
						</QueryState>
					{/if}
				</div>
			{/snippet}
		</LineItemsEditor>
		<TextareaField
			label="Reason"
			name="reason"
			maxlength={1000}
			bind:value={form.values.reason}
			error={form.errors.reason}
		/>
	{/snippet}
</FormSheet>
