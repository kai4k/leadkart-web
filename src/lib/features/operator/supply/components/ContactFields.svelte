<script lang="ts">
	/** The fields of one contact, shared by the Edit and Add sheets. Each `name` is the wire field, so Go's errors land. */
	import { Select, TagInput, TextField } from '#lib/components/form/index.ts';
	import Switch from '#lib/components/form/Switch.svelte';
	import type { Form } from '#lib/hooks/index.ts';
	import { GST_STATE_OPTIONS } from '#lib/utils/gst-states.ts';
	import {
		BUSINESS_TYPE_LABEL,
		BUY_TIMELINE_LABEL,
		MEDICINE_SYSTEM_LABEL,
		ORDER_VALUE_LABEL
	} from '#lib/utils/lead-profile-labels.ts';
	import type { contactFormSchema } from '../schemas';

	let { form }: { form: Form<typeof contactFormSchema> } = $props();

	const options = (labels: Readonly<Record<string, string>>) =>
		Object.entries(labels).map(([value, label]) => ({ value, label }));
	// Go matches the state's name as typed, not its GST code
	const states = GST_STATE_OPTIONS.map((s) => ({ value: s.label, label: s.label }));
</script>

<TextField
	label="Contact name"
	name="contact_name"
	bind:value={form.values.contact_name}
	error={form.errors.contact_name}
	required
/>
<TextField
	label="Mobile"
	name="mobile_e164"
	format="phone"
	bind:value={form.values.mobile_e164}
	error={form.errors.mobile_e164}
	required
/>
<TextField
	label="Email"
	name="email"
	format="email"
	bind:value={form.values.email}
	error={form.errors.email}
/>
<TextField
	label="Address"
	name="street"
	bind:value={form.values.street}
	error={form.errors.street}
/>
<div class="grid grid-cols-2 gap-3">
	<TextField
		label="City"
		name="city"
		bind:value={form.values.city}
		error={form.errors.city}
		required
	/>
	<TextField
		label="District"
		name="district"
		bind:value={form.values.district}
		error={form.errors.district}
		required
	/>
	<Select
		label="State"
		name="state"
		placeholder="Pick a state"
		bind:value={form.values.state}
		options={states}
		error={form.errors.state}
		required
	/>
	<TextField
		label="PIN code"
		name="pincode"
		format="pincode"
		bind:value={form.values.pincode}
		error={form.errors.pincode}
		required
	/>
</div>
<Select
	label="Business"
	name="business_type"
	placeholder="Pick one"
	bind:value={form.values.business_type}
	options={options(BUSINESS_TYPE_LABEL)}
	error={form.errors.business_type}
	required
/>
<Select
	label="Medicine system"
	name="medicine_system"
	placeholder="Pick one"
	bind:value={form.values.medicine_system}
	options={options(MEDICINE_SYSTEM_LABEL)}
	error={form.errors.medicine_system}
	required
/>
<Select
	label="Expected order"
	name="order_value"
	placeholder="Pick one"
	bind:value={form.values.order_value}
	options={options(ORDER_VALUE_LABEL)}
	error={form.errors.order_value}
	required
/>
<Select
	label="Wants to buy"
	name="buy_timeline"
	placeholder="Pick one"
	bind:value={form.values.buy_timeline}
	options={options(BUY_TIMELINE_LABEL)}
	error={form.errors.buy_timeline}
	required
/>
<TagInput
	label="Products"
	name="product_ranges"
	bind:value={form.values.product_ranges}
	error={form.errors.product_ranges}
/>
<TagInput
	label="Dosage forms"
	name="dosage_forms"
	bind:value={form.values.dosage_forms}
	error={form.errors.dosage_forms}
/>
<Switch label="Has a drug licence" bind:checked={form.values.has_drug_licence} />
<Switch label="Has GST" bind:checked={form.values.has_gst} />
{#if form.values.has_gst}
	<TextField
		label="GSTIN"
		name="gst_number"
		format="gstin"
		bind:value={form.values.gst_number}
		error={form.errors.gst_number}
	/>
{/if}
<Switch label="Has PAN" bind:checked={form.values.has_pan} />
{#if form.values.has_pan}
	<TextField
		label="PAN"
		name="pan_number"
		format="pan"
		bind:value={form.values.pan_number}
		error={form.errors.pan_number}
	/>
{/if}
