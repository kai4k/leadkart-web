<script lang="ts">
	/**
	 * Pack a confirmed order. Go checks the details before the order moves (carrier, at least one box, weight, a delivery
	 * day in the future) and refuses expired stock, so a refusal leaves the order confirmed: the dialog shows it.
	 */
	import { createCommandSubmit } from '#lib/api/command-submit.ts';
	import { DatePicker, FormDialog, NumberInput, TextField } from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { packOrderMutation } from '../queries';
	import { packOrderSchema } from '../schemas';
	import { packBody } from '../view-models';
	import PickAnotherBatch from './PickAnotherBatch.svelte';

	type Props = { orderId: string; open: boolean; onOpenChange: (open: boolean) => void };
	let { orderId, open = $bindable(false), onOpenChange }: Props = $props();

	const mutation = packOrderMutation();
	useResetOnChange(() => open, mutation);
	const submit = createCommandSubmit(mutation, () => open);
</script>

<FormDialog
	bind:open
	{onOpenChange}
	title="Pack order"
	description="Say how it ships. The consignment note is made from this."
	submitLabel="Mark packed"
	schema={packOrderSchema}
	initial={() => ({ carrier_name: '', box_count: 1, weight_kg: 0, expected_delivery_date: '' })}
	onSubmit={(v) => submit({ id: orderId, req: packBody(v) })}
	formId="pack-form"
	validateOn="blur"
	errorLines={{
		422: 'Check the carrier, boxes, weight and delivery day, and that no batch on the order has expired.'
	}}
>
	{#snippet fields(form)}
		<PickAnotherBatch {orderId} error={mutation.error} onPicked={() => onOpenChange(false)} />
		<TextField
			label="Carrier"
			name="carrier_name"
			bind:value={form.values.carrier_name}
			maxlength={200}
			required
			error={form.errors.carrier_name}
		/>
		<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
			<NumberInput
				label="Boxes"
				name="box_count"
				min={1}
				precision={0}
				bind:value={() => form.values.box_count || null, (v) => (form.values.box_count = v ?? 0)}
				required
				error={form.errors.box_count}
			/>
			<NumberInput
				label="Weight"
				name="weight_kg"
				suffix="kg"
				min={0}
				precision={2}
				bind:value={() => form.values.weight_kg || null, (v) => (form.values.weight_kg = v ?? 0)}
				required
				error={form.errors.weight_kg}
			/>
		</div>
		<DatePicker
			label="Expected delivery (optional)"
			valueString={form.values.expected_delivery_date ?? ''}
			onValueStringChange={(v) => (form.values.expected_delivery_date = v)}
			error={form.errors.expected_delivery_date}
		/>
	{/snippet}
</FormDialog>
