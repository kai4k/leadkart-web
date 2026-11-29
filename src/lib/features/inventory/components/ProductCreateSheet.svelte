<script lang="ts">
	/**
	 * Add a medicine. SKU, dosage form, pack size and HSN code are asked for here and fixed afterwards. The GST rate is
	 * picked from the company's own list (Go: `gst_rate_id`); a medicine's category and drug schedule are optional unless the
	 * company made the schedule required. Go answers the new id; the page opens the medicine.
	 */
	import { Alert } from '#lib/components/ui/index.ts';
	import { FormSheet, TextField } from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { createProductFieldRefs } from '../product-field-refs.svelte';
	import { createProductMutation } from '../queries';
	import { createProductFormSchema, withScheduleMode } from '../schemas';
	import { createProductBody } from '../view-models';
	import { productFields } from './ProductFields.svelte';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		/** called with the new medicine's id, so the page can open it */
		onCreated: (id: string) => void;
	};
	let { open = $bindable(false), onOpenChange, onCreated }: Props = $props();

	const create = createProductMutation();
	useResetOnChange(() => open, create);
	const lists = createProductFieldRefs(() => open);
</script>

<FormSheet
	bind:open
	{onOpenChange}
	size="lg"
	title="Add a medicine"
	description="What you sell, with the GST rate and HSN code that go on its invoice."
	submitLabel="Add medicine"
	schema={withScheduleMode(createProductFormSchema, lists.refs.schedule?.mode)}
	initial={() => ({
		sku: '',
		dosage_form: '',
		pack_size: '',
		hsn_code: '',
		name: '',
		gst_rate_id: '',
		manufacturer: '',
		generic_name: '',
		composition: '',
		storage_condition: '',
		default_sale_rupees: undefined,
		drug_schedule: '',
		product_category: '',
		reorder_level: 0,
		expiry_alert_threshold_days: 90
	})}
	onSubmit={async (values) => {
		const made = await create.mutateAsync(createProductBody(values));
		onCreated(made.product_id);
	}}
	formId="product-create-form"
	validateOn="blur"
	errorLines={{ 409: 'A medicine with this SKU already exists.' }}
>
	{#snippet fields(form)}
		{#if lists.failed}
			<Alert variant="destructive">
				The company's GST rates or categories could not be read. Close this and try again.
			</Alert>
		{/if}
		<TextField
			label="SKU"
			name="sku"
			bind:value={form.values.sku}
			error={form.errors.sku}
			maxlength={64}
			hint="Your own code for it. Printed on invoices and never reused."
			required
		/>
		<TextField
			label="Dosage form"
			name="dosage_form"
			bind:value={form.values.dosage_form}
			error={form.errors.dosage_form}
			maxlength={50}
			placeholder="Tablet, Syrup, Capsule"
			required
		/>
		<TextField
			label="Pack size"
			name="pack_size"
			bind:value={form.values.pack_size}
			error={form.errors.pack_size}
			maxlength={100}
			placeholder="10 x 10"
			required
		/>
		<TextField
			label="HSN code"
			name="hsn_code"
			bind:value={form.values.hsn_code}
			error={form.errors.hsn_code}
			maxlength={8}
			inputmode="numeric"
			hint="4, 6 or 8 digits."
			required
		/>
		{@render productFields(form, lists.refs)}
	{/snippet}
</FormSheet>
