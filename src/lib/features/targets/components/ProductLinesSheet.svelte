<script lang="ts">
	/**
	 * A member's product targets for the month, in boxes: add a product from the catalogue (typeahead), set the
	 * boxes, remove a line. "Apply" puts the lines on the grid; they are sent with the plan when the grid is saved.
	 * Go accepts only active products: a line whose product was deactivated since is refused (`product_inactive`)
	 * until it is removed here, which the sheet says.
	 */
	import { _ } from 'svelte-i18n';
	import { z } from 'zod';
	import { Combobox, FormSheet, NumberInput } from '#lib/components/form/index.ts';
	import { Alert, Button } from '#lib/components/ui/index.ts';
	import { createProductPicker } from '#lib/features/inventory/index.ts';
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

	const schema = $derived(
		z.object({
			lines: z
				.array(
					z.object({
						product_id: z.string(),
						name: z.string(),
						// a schema's message is a catalogue key: the field's renderer says it (fieldMessageText)
						quantity: z.number().int().min(1, 'targets.errors.boxesMin')
					})
				)
				.max(200, 'targets.errors.linesMax')
		})
	);
	const picker = createProductPicker();
</script>

<FormSheet
	bind:open
	{onOpenChange}
	title={$_('targets.lines.title', { values: { name: member } })}
	description={$_('targets.lines.description')}
	submitLabel={$_('targets.lines.submit')}
	{schema}
	initial={() => ({ lines: lines.map((l) => ({ ...l })) })}
	onSubmit={async (values) => onApply(values.lines)}
	formId="target-product-lines-form"
>
	{#snippet fields(form)}
		<Combobox
			label={$_('targets.lines.add')}
			placeholder={$_('targets.lines.search')}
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
			<Alert variant="destructive">{$_('targets.lines.searchFailed')}</Alert>
		{/if}
		{#each form.values.lines as line, i (line.product_id)}
			<div
				class="material-tray rounded-control grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 p-3"
			>
				<p class="min-w-0 truncate text-sm font-medium">{line.name}</p>
				<Button
					variant="ghost"
					size="sm"
					aria-label={$_('targets.lines.remove', { values: { name: line.name } })}
					onclick={() => (form.values.lines = form.values.lines.filter((_line, j) => j !== i))}
				>
					<Icon icon={X} size="xs" />
				</Button>
				<div class="col-span-2">
					<!-- the schema refuses the lines as a whole (`lines`): its boxes rule is said on each line it is about -->
					<NumberInput
						label={$_('targets.lines.boxes')}
						min={1}
						precision={0}
						bind:value={() => line.quantity, (v) => (line.quantity = v ?? 1)}
						error={form.errors.lines && line.quantity < 1
							? $_('targets.errors.boxesMin')
							: undefined}
					/>
				</div>
			</div>
		{/each}
	{/snippet}
</FormSheet>
