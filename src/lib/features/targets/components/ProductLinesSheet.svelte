<script lang="ts">
	/**
	 * A member's product targets for the month, in boxes: add a product from the catalogue (typeahead), set the
	 * boxes, remove a line. "Apply" puts the lines on the grid; they are sent with the plan when the grid is saved.
	 * Go accepts only active products: a line whose product was deactivated since is refused (`product_inactive`)
	 * until it is removed here, which the sheet says. The lines are the shared `LineItemsEditor` (the form's `lines`):
	 * a line under one box says so on that line, more than 200 products under the lines.
	 */
	import { _ } from 'svelte-i18n';
	import { z } from 'zod';
	import { Combobox, FormSheet, type LineColumn } from '#lib/components/form/index.ts';
	import LineItemsEditor from '#lib/components/form/LineItemsEditor.svelte';
	import { Alert } from '#lib/components/ui/index.ts';
	import { createProductPicker } from '#lib/features/inventory/index.ts';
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
						// a schema's message is a catalogue key: the line editor says it on that line
						quantity: z.number().int().min(1, 'targets.errors.boxesMin')
					})
				)
				.max(200, 'targets.errors.linesMax')
		})
	);
	const columns: LineColumn<LineEdit & Record<string, unknown>>[] = $derived([
		{ key: 'quantity', label: $_('targets.lines.boxes'), kind: 'integer', min: 1 }
	]);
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
		<LineItemsEditor
			bind:lines={form.values.lines}
			{columns}
			label={$_('targets.lines.title', { values: { name: member } })}
			name="lines"
			title={(l) => l.name}
			errors={form.errors}
			testId="target-product-lines"
		>
			{#snippet adder()}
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
			{/snippet}
		</LineItemsEditor>
	{/snippet}
</FormSheet>
