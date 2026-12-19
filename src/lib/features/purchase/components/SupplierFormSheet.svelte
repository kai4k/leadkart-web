<script lang="ts">
	/**
	 * Add a supplier or manufacturer, or change one. The state is picked by name from the one GST state list (a lead's
	 * too), and a GSTIN typed first fills it from its first two digits. It decides
	 * whether a bill carries CGST + SGST or IGST. A micro or small supplier (MSME) must be paid within 45 days of the
	 * bill (the MSMED Act), which Go applies to the due date whatever the agreed terms say.
	 */
	import {
		FormSheet,
		NumberInput,
		Select,
		TextareaField,
		TextField
	} from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { GST_STATE_OPTIONS } from '#lib/utils/gst-states.ts';
	import { gstinStateCode } from '#lib/utils/indian-formats.ts';
	import { createSupplierMutation, updateSupplierMutation } from '../queries';
	import {
		MSME_CATEGORIES,
		SUPPLIER_KINDS,
		supplierFormSchemaFor,
		type Supplier
	} from '../schemas';
	import { supplierFormInitial, toSupplierBody } from '../view-models';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		/** the supplier being changed; absent = a new one */
		supplier?: Supplier;
		onCreated?: (id: string) => void;
	};
	let { open = $bindable(false), onOpenChange, supplier, onCreated }: Props = $props();

	const create = createSupplierMutation();
	const update = updateSupplierMutation();
	useResetOnChange(() => open, create, update);
	// an imported supplier without a state saves its other details with the state still open (BFF 5ac)
	const stateOpen = $derived(supplier?.state_code === '');
</script>

<FormSheet
	bind:open
	{onOpenChange}
	size="lg"
	title={supplier ? 'Change supplier' : 'New supplier'}
	description="Who you buy from: a manufacturer, a packing material supplier or any other supplier."
	submitLabel={supplier ? 'Save supplier' : 'Add supplier'}
	schema={supplierFormSchemaFor(supplier)}
	initial={() => supplierFormInitial(supplier)}
	onSubmit={async (v) => {
		const body = toSupplierBody(v);
		if (supplier) await update.mutateAsync({ id: supplier.id, body });
		else {
			const made = await create.mutateAsync(body);
			if (made) onCreated?.(made.id);
		}
	}}
	formId="supplier-form"
	validateOn="blur"
	errorLines={{ 409: 'A supplier with this GSTIN already exists.' }}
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
		<Select
			label="Kind"
			name="kind"
			options={SUPPLIER_KINDS}
			required
			bind:value={() => form.values.kind, (v) => (form.values.kind = v as typeof form.values.kind)}
			error={form.errors.kind}
		/>
		<div class="grid grid-cols-2 gap-3">
			<TextField
				label="GSTIN"
				name="gstin"
				maxlength={15}
				bind:value={form.values.gstin}
				error={form.errors.gstin}
				oninput={() => {
					form.values.state_code ||= gstinStateCode(form.values.gstin) ?? '';
				}}
			/>
			<Select
				label="State"
				name="state_code"
				hint={stateOpen
					? "Until it has one, no bill, debit note or challan is made for this supplier. Filled from the GSTIN's first two digits."
					: "Filled from the GSTIN's first two digits"}
				placeholder="Choose the state"
				options={GST_STATE_OPTIONS}
				required={!stateOpen}
				bind:value={form.values.state_code}
				error={form.errors.state_code}
			/>
			<TextField
				label="PAN"
				name="pan"
				maxlength={10}
				bind:value={form.values.pan}
				error={form.errors.pan}
			/>
			<NumberInput
				label="Payment terms (days)"
				name="payment_terms_days"
				min={0}
				max={365}
				bind:value={
					() => form.values.payment_terms_days, (v) => (form.values.payment_terms_days = v ?? 0)
				}
				error={form.errors.payment_terms_days}
			/>
		</div>
		<div class="grid grid-cols-2 gap-3">
			<TextField
				label="Phone"
				name="phone"
				maxlength={30}
				bind:value={form.values.phone}
				error={form.errors.phone}
			/>
			<TextField
				label="Email"
				name="email"
				maxlength={200}
				bind:value={form.values.email}
				error={form.errors.email}
			/>
		</div>
		<TextareaField
			label="Address"
			name="address"
			maxlength={500}
			bind:value={form.values.address}
			error={form.errors.address}
		/>
		<div class="grid grid-cols-2 gap-3">
			<Select
				label="MSME category"
				name="msme_category"
				options={MSME_CATEGORIES}
				bind:value={
					() => form.values.msme_category,
					(v) => (form.values.msme_category = v as typeof form.values.msme_category)
				}
				error={form.errors.msme_category}
			/>
			<TextField
				label="Udyam number"
				name="msme_udyam"
				maxlength={30}
				bind:value={form.values.msme_udyam}
				error={form.errors.msme_udyam}
			/>
			<TextField
				label="Drug licence"
				name="drug_licence"
				maxlength={100}
				bind:value={form.values.drug_licence}
				error={form.errors.drug_licence}
			/>
			<TextField
				label="Manufacturing licence"
				name="mfg_licence"
				maxlength={100}
				bind:value={form.values.mfg_licence}
				error={form.errors.mfg_licence}
			/>
		</div>
	{/snippet}
</FormSheet>
