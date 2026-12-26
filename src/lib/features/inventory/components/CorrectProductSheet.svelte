<script lang="ts">
	/**
	 * Correct a medicine's HSN code, pack size or dosage form (`POST /inventory/products/{productId}/corrections`): only
	 * the values it has are asked, only what changed is sent, with the reason. Invoices already made keep what they say.
	 */
	import { FormSheet } from '#lib/components/form/index.ts';
	import { createCommandSubmit } from '#lib/api/command-submit.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { correctProductMutation } from '../queries';
	import { correctProductFormSchema, refusingBlanked, type Product } from '../schemas';
	import { productCorrectionBody, productCorrectionInitial } from '../view-models';
	import CorrectionReason from './CorrectionReason.svelte';
	import { identityFields } from './ProductFields.svelte';

	type Props = { open: boolean; onOpenChange: (open: boolean) => void; product: Product };
	let { open = $bindable(false), onOpenChange, product }: Props = $props();

	const correct = correctProductMutation();
	const submit = createCommandSubmit(correct, () => open);
	useResetOnChange(() => open, correct);
	const printed = $derived(productCorrectionInitial(product));
</script>

<FormSheet
	bind:open
	{onOpenChange}
	title="Correct {product.name}"
	description="For a typing mistake. Invoices already raised keep what they say."
	submitLabel="Save correction"
	schema={refusingBlanked(correctProductFormSchema, () => printed)}
	initial={() => printed}
	onSubmit={async (values) => {
		await submit({ id: product.id, body: productCorrectionBody(printed, values) });
	}}
	formId="product-correct-form"
	validateOn="blur"
	errorLines={{ 404: 'This medicine is no longer available to you.' }}
>
	{#snippet fields(form)}
		{@render identityFields(
			form,
			{
				dosage_form: Boolean(printed.dosage_form),
				pack_size: Boolean(printed.pack_size),
				hsn_code: Boolean(printed.hsn_code)
			},
			false
		)}
		<CorrectionReason bind:value={form.values.reason} error={form.errors.reason} />
	{/snippet}
</FormSheet>
