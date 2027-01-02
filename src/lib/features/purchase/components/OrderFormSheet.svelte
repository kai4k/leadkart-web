<script lang="ts">
	/**
	 * Make a purchase order to a supplier, or change a draft one. A new order is a draft until it is placed (there is no
	 * approval step: whoever may manage orders places it). A free quantity is stock the supplier adds without charge;
	 * Go works the landed rate from it.
	 */
	import {
		DatePicker,
		FormSheet,
		TextareaField,
		type LineColumn
	} from '#lib/components/form/index.ts';
	import LineItemsEditor from '#lib/components/form/LineItemsEditor.svelte';
	import MissingFieldNote, { saidByNote } from '#lib/components/feedback/MissingFieldNote.svelte';
	import { session } from '#lib/features/auth/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { formatMoney } from '#lib/utils/format.ts';
	import { rupeesToPaise } from '#lib/utils/money.ts';
	import { createOrderMutation, editOrderMutation } from '../queries';
	import { orderFormSchema, type OrderLineForm, type PurchaseOrderDto } from '../schemas';
	import { orderLinesToForm, toOrderBody } from '../view-models';
	import ItemAdder from './ItemAdder.svelte';
	import SupplierSelect from './SupplierSelect.svelte';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		/** the draft being changed; absent = a new order */
		order?: PurchaseOrderDto;
		/** a new order starts from this supplier and these lines (a reorder suggestion) */
		start?: { supplier_id: string; lines: OrderLineForm[] };
		onCreated?: (id: string) => void;
	};
	let { open = $bindable(false), onOpenChange, order, start, onCreated }: Props = $props();

	const create = createOrderMutation();
	const edit = editOrderMutation();
	useResetOnChange(() => open, create, edit);

	const COLUMNS: LineColumn<OrderLineForm>[] = [
		{ key: 'ordered_qty', label: 'Quantity', kind: 'integer', min: 1 },
		{ key: 'free_qty', label: 'Free quantity', kind: 'integer', optional: true },
		{ key: 'rate_rupees', label: 'Rate per unit', kind: 'money', zeroIsBlank: true }
	];
	// the version of the draft the fields were filled from, which may be older than `order` by now
	let seededVersion = 0;
	const total = (lines: OrderLineForm[]) =>
		lines.reduce((s, l) => s + l.ordered_qty * rupeesToPaise(l.rate_rupees), 0);
</script>

<FormSheet
	bind:open
	{onOpenChange}
	size="lg"
	title={order ? `Change ${order.number}` : 'New purchase order'}
	description="An order to a manufacturer or supplier. Goods are booked in against it when they arrive."
	submitLabel={order ? 'Save order' : 'Save as draft'}
	schema={orderFormSchema}
	initial={() => {
		seededVersion = order?.version ?? 0;
		return {
			supplier_id: order?.supplier_id ?? start?.supplier_id ?? '',
			expected_on: order?.expected_on ?? undefined,
			notes: order?.notes ?? '',
			lines: order ? orderLinesToForm(order) : (start?.lines ?? [])
		};
	}}
	onSubmit={async (v) => {
		const body = toOrderBody(v);
		if (order)
			await edit.mutateAsync({
				id: order.id,
				body: { ...body, expected_version: seededVersion }
			});
		else {
			const made = await create.mutateAsync(body);
			if (made) onCreated?.(made.id);
		}
	}}
	says={saidByNote}
	formId="purchase-order-form"
	validateOn="blur"
	errorLines={{
		404: 'That supplier or item was not found.',
		409: 'This order can no longer be changed.'
	}}
>
	{#snippet fields(form)}
		<!-- a refusal for a field a record misses (the company's GSTIN, a medicine's GST rate) names it and its record -->
		<MissingFieldNote
			error={create.error ?? edit.error}
			caps={session.capabilities}
			inTenantContext={session.inTenantContext}
		/>
		<SupplierSelect
			value={form.values.supplier_id}
			onChange={(id) => (form.values.supplier_id = id)}
			disabled={Boolean(order)}
			error={form.errors.supplier_id}
		/>
		<DatePicker
			label="Expected on"
			hint="The date the supplier promised"
			bind:valueString={
				() => form.values.expected_on ?? '', (v) => (form.values.expected_on = v || undefined)
			}
		/>
		<LineItemsEditor
			bind:lines={form.values.lines}
			columns={COLUMNS}
			label="Order lines"
			title={(l) => l.label}
			name="lines"
			errors={form.errors}
			testId="order-lines"
		>
			{#snippet adder()}
				<ItemAdder
					onPick={(item) => {
						if (form.values.lines.some((l) => l.item_id === item.id)) return;
						form.values.lines = [
							...form.values.lines,
							{
								kind: item.kind,
								item_id: item.id,
								label: item.label,
								ordered_qty: 1,
								free_qty: 0,
								// the supplier's rate is typed: the catalogue knows only what the company sells at
								rate_rupees: 0
							}
						];
					}}
				/>
			{/snippet}
			{#snippet summary()}
				{#if form.values.lines.length > 0}
					<p class="flex justify-between text-sm font-semibold">
						<span>Order value before GST</span>
						<span class="tabular-nums">{formatMoney(total(form.values.lines))}</span>
					</p>
				{/if}
			{/snippet}
		</LineItemsEditor>
		<TextareaField
			label="Notes"
			name="notes"
			maxlength={1000}
			bind:value={form.values.notes}
			error={form.errors.notes}
		/>
	{/snippet}
</FormSheet>
