<script lang="ts">
	/**
	 * What a tier sells a lead as: tier, sale limit and price override. Picking a tier fills its sale limit; its price
	 * stands unless one is typed.
	 */
	import { NumberInput, Select, TextField } from '#lib/components/form/index.ts';
	import type { Form } from '#lib/hooks/index.ts';
	import type {
		approveUploadSchema,
		editListingSchema,
		Tier,
		verifyContactSchema
	} from '../schemas';
	import { tierOptions, verifyDefaults } from '../view-models';

	let {
		form,
		tiers
	}: {
		form:
			| Form<typeof verifyContactSchema>
			| Form<typeof approveUploadSchema>
			| Form<typeof editListingSchema>;
		tiers: readonly Tier[];
	} = $props();

	const picked = $derived(verifyDefaults(tiers, form.values.tier));
</script>

<Select
	label="Tier"
	name="tier"
	bind:value={form.values.tier}
	options={tierOptions(tiers)}
	onchange={(e) => {
		const next = verifyDefaults(tiers, e.currentTarget.value);
		if (next) form.values.sale_limit = next.saleLimit;
	}}
	error={form.errors.tier}
	required
/>
<NumberInput
	label="Sale limit"
	name="sale_limit"
	bind:value={form.values.sale_limit}
	min={1}
	max={50}
	hint="How many companies may buy this lead."
	error={form.errors.sale_limit}
	required
/>
<TextField
	label="Price override (₹)"
	name="price_override"
	inputmode="decimal"
	bind:value={form.values.price_override}
	hint={picked?.priceHint}
	error={form.errors.price_override}
/>
