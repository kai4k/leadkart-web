<script lang="ts">
	/**
	 * A member's product targets for the month, in boxes: add a product from the catalogue (typeahead), set the
	 * boxes, remove a line. "Apply" puts the lines on the grid; they are sent with the plan when the grid is saved
	 * (Go checks the products are active).
	 */
	import { z } from 'zod';
	import { Combobox, FormSheet, NumberInput } from '#lib/components/form/index.ts';
	import { Alert, Button } from '#lib/components/ui/index.ts';
	import { createProductPicker } from '#lib/features/orders/index.ts';
	import { Icon, X } from '#lib/icons/index.ts';
	import type { LineEdit } from '../view-models';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		member: string;
		lines: readonly LineEdit[];
		onApply: (lines: LineEdit[]) => void;
	};
	let { open = $bindable(false), onOpenChange, member, lines, onApply }: Props = $props();

	const schema = z.object({
		lines: z
			.array(
				z.object({
					product_id: z.string(),
					name: z.string(),
					quantity: z.number().int().min(1, 'Boxes must be at least 1')
				})
			)
			.max(200, 'At most 200 products')
	});
	const picker = createProductPicker();
</script>

<FormSheet
	bind:open
	{onOpenChange}
	title="Product targets: {member}"
	description="Boxes of each product to sell this month."
	submitLabel="Apply"
	{schema}
	initial={() => ({ lines: lines.map((l) => ({ ...l })) })}
	onSubmit={async (values) => onApply(values.lines)}
	formId="target-product-lines-form"
>
	{#snippet fields(form)}
		<Combobox
			label="Add a product"
			placeholder="Search by name or SKU"
			options={picker.options}
			value=""
			onValueChange={(productId) => {
				const hit = picker.hits.find((h) => h.id === productId);
				if (!hit || form.values.lines.some((l) => l.product_id === hit.id)) return;
				form.values.lines = [
					...form.values.lines,
					{ product_id: hit.id, name: hit.name, quantity: 1 }
				];
				picker.setQuery('');
			}}
			onInput={picker.setQuery}
			loading={picker.loading}
			emptyState={picker.emptyState}
		/>
		{#if picker.failed}
			<Alert variant="destructive">The product search could not be completed. Try again.</Alert>
		{/if}
		{#each form.values.lines as line, i (line.product_id)}
			<div
				class="material-tray rounded-control grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 p-3"
			>
				<p class="min-w-0 truncate text-sm font-medium">{line.name}</p>
				<Button
					variant="ghost"
					size="sm"
					aria-label="Remove {line.name}"
					onclick={() => (form.values.lines = form.values.lines.filter((_, j) => j !== i))}
				>
					<Icon icon={X} size="xs" />
				</Button>
				<div class="col-span-2">
					<NumberInput
						label="Boxes"
						min={1}
						precision={0}
						bind:value={() => line.quantity, (v) => (line.quantity = v ?? 1)}
					/>
				</div>
			</div>
		{/each}
	{/snippet}
</FormSheet>
