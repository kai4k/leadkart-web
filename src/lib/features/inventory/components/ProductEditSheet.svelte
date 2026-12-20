<script lang="ts">
	/**
	 * Edit a medicine. The SKU, dosage form, pack size and HSN code are fixed once it has them, so they are shown, not
	 * asked for; one an import left missing is asked for and filled once (Go's fill-only patch). Go answers the medicine,
	 * written straight into its detail.
	 */
	import { Alert } from '#lib/components/ui/index.ts';
	import { FormSheet } from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { paiseToRupees } from '#lib/utils/money.ts';
	import { createProductFieldRefs } from '../product-field-refs.svelte';
	import { updateProductMutation } from '../queries';
	import { updateProductFormSchema, withScheduleMode, type Product } from '../schemas';
	import { updateProductBody } from '../view-models';
	import { productFields } from './ProductFields.svelte';

	type Props = { open: boolean; onOpenChange: (open: boolean) => void; product: Product };
	let { open = $bindable(false), onOpenChange, product }: Props = $props();

	const update = updateProductMutation();
	useResetOnChange(() => open, update);
	const lists = createProductFieldRefs(() => open);
</script>

<FormSheet
	bind:open
	{onOpenChange}
	size="lg"
	title="Edit {product.name}"
	submitLabel="Save"
	schema={withScheduleMode(updateProductFormSchema, lists.refs.schedule?.mode)}
	initial={() => ({
		name: product.name,
		gst_rate_id: product.gst_rate_id ?? '',
		manufacturer: product.manufacturer ?? '',
		generic_name: product.generic_name ?? '',
		composition: product.composition ?? '',
		storage_condition: product.storage_condition ?? '',
		default_sale_rupees:
			product.default_sale_rate_paise > 0
				? paiseToRupees(product.default_sale_rate_paise)
				: undefined,
		drug_schedule: product.drug_schedule ?? '',
		product_category: product.product_category,
		own_brand:
			product.own_brand === null
				? ('' as const)
				: product.own_brand
					? ('yes' as const)
					: ('no' as const),
		reorder_level: product.reorder_level,
		expiry_alert_threshold_days: product.expiry_alert_threshold_days,
		dosage_form: '',
		pack_size: '',
		hsn_code: ''
	})}
	onSubmit={async (values) => {
		await update.mutateAsync({ id: product.id, body: updateProductBody(values) });
	}}
	formId="product-edit-form"
	validateOn="blur"
	errorLines={{ 404: 'This medicine is no longer available to you.' }}
>
	{#snippet fields(form)}
		{#if lists.failed}
			<Alert variant="destructive">
				The company's GST rates or categories could not be read. Close this and try again.
			</Alert>
		{/if}
		{@render productFields(form, lists.refs, {
			sku: product.sku,
			dosage_form: product.dosage_form,
			pack_size: product.pack_size,
			hsn_code: product.hsn_code
		})}
	{/snippet}
</FormSheet>
