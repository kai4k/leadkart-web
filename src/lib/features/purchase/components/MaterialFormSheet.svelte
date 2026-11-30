<script lang="ts">
	/** Add a packing material (cartons, labels, foils) or change one. Its stock is counted in the unit named here. */
	import { FormSheet, NumberInput, TextField } from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { createMaterialMutation, updateMaterialMutation } from '../queries';
	import { materialFormSchema, type Material } from '../schemas';
	import { materialFormInitial, toMaterialBody } from '../view-models';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		material?: Material;
		onCreated?: (id: string) => void;
	};
	let { open = $bindable(false), onOpenChange, material, onCreated }: Props = $props();

	const create = createMaterialMutation();
	const update = updateMaterialMutation();
	useResetOnChange(() => open, create, update);
</script>

<FormSheet
	bind:open
	{onOpenChange}
	title={material ? 'Change packing material' : 'New packing material'}
	description="Held as stock, so a job worker's balance and what you have left are always known."
	submitLabel={material ? 'Save material' : 'Add material'}
	schema={materialFormSchema}
	initial={() => materialFormInitial(material)}
	onSubmit={async (v) => {
		const body = toMaterialBody(v);
		if (material) await update.mutateAsync({ id: material.id, body });
		else {
			const made = await create.mutateAsync(body);
			if (made) onCreated?.(made.id);
		}
	}}
	formId="material-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<TextField
			label="Name"
			name="name"
			maxlength={200}
			required
			bind:value={form.values.name}
			error={form.errors.name}
		/>
		<div class="grid grid-cols-2 gap-3">
			<TextField
				label="Unit"
				name="unit"
				hint="pcs, kg, roll"
				maxlength={20}
				required
				bind:value={form.values.unit}
				error={form.errors.unit}
			/>
			<TextField
				label="HSN"
				name="hsn"
				maxlength={8}
				bind:value={form.values.hsn}
				error={form.errors.hsn}
			/>
			<NumberInput
				label="GST rate"
				name="gst_rate_percent"
				suffix="%"
				min={0}
				max={28}
				precision={2}
				bind:value={
					() => form.values.gst_rate_percent, (v) => (form.values.gst_rate_percent = v ?? 0)
				}
				error={form.errors.gst_rate_percent}
			/>
			<NumberInput
				label="Reorder level"
				name="reorder_level"
				min={0}
				bind:value={() => form.values.reorder_level, (v) => (form.values.reorder_level = v ?? 0)}
				error={form.errors.reorder_level}
			/>
		</div>
	{/snippet}
</FormSheet>
