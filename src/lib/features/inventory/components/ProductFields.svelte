<script lang="ts" module>
	/**
	 * The fields a medicine's form shares, create and edit. Exported as a snippet (it holds no state of its own), so each
	 * sheet renders it inside its own form and the form owns the values. `fixed` is the edit mode: the SKU, dosage form,
	 * pack size and HSN code are fixed once a medicine has them, so they are shown, not asked for; one an import left
	 * missing is asked for once (Go's fill-only `UpdateProductRequest`). `identityFields` asks for them: every one on
	 * create, the missing ones on edit.
	 */
	import {
		NumberInput,
		Select,
		TextareaField,
		TextField,
		type SelectOption
	} from '#lib/components/form/index.ts';
	import { DescriptionList } from '#lib/components/ui/index.ts';
	import type { FieldErrors } from '#lib/hooks/use-form.svelte.ts';
	import type { ScheduleClasses, UpdateProductForm } from '../schemas';

	export type ProductFieldRefs = {
		gstRates: readonly SelectOption[];
		categories: readonly SelectOption[];
		schedule: ScheduleClasses | undefined;
	};
	/** What the shared fields read and write: a form whose values include the update form's. */
	export type ProductFormLike = { values: UpdateProductForm; errors: FieldErrors };
	/** The dosage form, pack size and HSN code alone, as a correction also edits them. */
	export type IdentityFormLike = {
		values: Pick<UpdateProductForm, 'dosage_form' | 'pack_size' | 'hsn_code'>;
		errors: FieldErrors;
	};
	/** Which of the dosage form, pack size and HSN code the form asks for. */
	export type IdentityAsk = { dosage_form: boolean; pack_size: boolean; hsn_code: boolean };

	export { identityFields, productFields };
</script>

{#snippet identityFields(form: IdentityFormLike, ask: IdentityAsk, required: boolean)}
	{#if ask.dosage_form}
		<TextField
			label="Dosage form"
			name="dosage_form"
			bind:value={form.values.dosage_form}
			error={form.errors.dosage_form}
			maxlength={50}
			placeholder="Tablet, Syrup, Capsule"
			{required}
		/>
	{/if}
	{#if ask.pack_size}
		<TextField
			label="Pack size"
			name="pack_size"
			bind:value={form.values.pack_size}
			error={form.errors.pack_size}
			maxlength={100}
			placeholder="10 x 10"
			{required}
		/>
	{/if}
	{#if ask.hsn_code}
		<TextField
			label="HSN code"
			name="hsn_code"
			bind:value={form.values.hsn_code}
			error={form.errors.hsn_code}
			maxlength={8}
			inputmode="numeric"
			hint="4, 6 or 8 digits."
			{required}
		/>
	{/if}
{/snippet}

{#snippet productFields(
	form: ProductFormLike,
	refs: ProductFieldRefs,
	fixed?: {
		sku: string;
		dosage_form: string | null;
		pack_size: string | null;
		hsn_code: string | null;
	}
)}
	<TextField
		label="Medicine name"
		name="name"
		bind:value={form.values.name}
		error={form.errors.name}
		maxlength={200}
		required
	/>
	{#if fixed}
		<DescriptionList
			items={[
				{ label: 'SKU', value: fixed.sku, mono: true },
				...(fixed.hsn_code ? [{ label: 'HSN code', value: fixed.hsn_code, mono: true }] : []),
				...(fixed.dosage_form ? [{ label: 'Dosage form', value: fixed.dosage_form }] : []),
				...(fixed.pack_size ? [{ label: 'Pack size', value: fixed.pack_size }] : [])
			]}
		/>
		{@render identityFields(
			form,
			{ dosage_form: !fixed.dosage_form, pack_size: !fixed.pack_size, hsn_code: !fixed.hsn_code },
			false
		)}
	{/if}
	<Select
		label="GST rate"
		name="gst_rate_id"
		bind:value={form.values.gst_rate_id}
		options={refs.gstRates}
		placeholder="Pick one of your company's rates"
		hint="The rates your company confirmed. A new one is added in settings."
		error={form.errors.gst_rate_id}
		required
	/>
	<TextField
		label="Manufacturer"
		name="manufacturer"
		bind:value={form.values.manufacturer}
		error={form.errors.manufacturer}
		maxlength={200}
	/>
	<TextField
		label="Generic name"
		name="generic_name"
		bind:value={form.values.generic_name}
		error={form.errors.generic_name}
		maxlength={200}
	/>
	<TextareaField
		label="Composition"
		name="composition"
		bind:value={form.values.composition}
		error={form.errors.composition}
		maxlength={1000}
		rows={2}
	/>
	<TextField
		label="Storage"
		name="storage_condition"
		bind:value={form.values.storage_condition}
		error={form.errors.storage_condition}
		maxlength={200}
		placeholder="Store below 25 C, away from light"
	/>
	<Select
		label="Own brand"
		name="own_brand"
		bind:value={form.values.own_brand}
		options={[
			{ value: 'yes', label: 'Yes, sold under our own brand' },
			{ value: 'no', label: 'No' }
		]}
		placeholder="Not said"
		error={form.errors.own_brand}
	/>
	<Select
		label="Category"
		name="product_category"
		bind:value={form.values.product_category}
		options={refs.categories}
		placeholder="Not given"
		error={form.errors.product_category}
	/>
	{#if refs.schedule && refs.schedule.mode !== 'off'}
		<Select
			label="Drug schedule"
			name="drug_schedule"
			bind:value={form.values.drug_schedule}
			options={refs.schedule.items.map((c) => ({ value: c.id, label: c.label }))}
			placeholder={refs.schedule.mode === 'required' ? 'Pick one' : 'Not given'}
			error={form.errors.drug_schedule}
			required={refs.schedule.mode === 'required'}
		/>
	{/if}
	<NumberInput
		label="Sale rate per pack"
		name="default_sale_rupees"
		prefix="₹"
		min={0}
		precision={2}
		hint="Offered when this medicine is quoted. Optional."
		bind:value={
			() => form.values.default_sale_rupees ?? null,
			(v) => (form.values.default_sale_rupees = v ?? undefined)
		}
		error={form.errors.default_sale_rupees}
	/>
	<NumberInput
		label="Reorder level"
		name="reorder_level"
		min={0}
		hint="The stock below which this medicine is flagged as running low. 0 never flags it."
		bind:value={() => form.values.reorder_level, (v) => (form.values.reorder_level = v ?? 0)}
		error={form.errors.reorder_level}
	/>
	<NumberInput
		label="Expiry alert (days)"
		name="expiry_alert_threshold_days"
		min={0}
		hint="Flag a batch this many days before its last sale day."
		bind:value={
			() => form.values.expiry_alert_threshold_days,
			(v) => (form.values.expiry_alert_threshold_days = v ?? 0)
		}
		error={form.errors.expiry_alert_threshold_days}
	/>
{/snippet}
