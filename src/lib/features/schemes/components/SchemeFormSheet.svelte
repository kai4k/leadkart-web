<script lang="ts">
	/** A new scheme, or a change of one (Go fixes its product, quantities and start date after create). */
	import {
		DatePicker,
		FormSheet,
		NumberInput,
		Select,
		TextField
	} from '#lib/components/form/index.ts';
	import TypeaheadField from '#lib/components/form/TypeaheadField.svelte';
	import { Button } from '#lib/components/ui/index.ts';
	import { createProductPicker } from '#lib/features/inventory/index.ts';
	import { createLeadPicker } from '#lib/features/leads/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { createSchemeMutation, updateSchemeMutation } from '../queries';
	import { schemeFormSchema, type SchemeDetail, type SchemeForm } from '../schemas';
	import { toUpdateRequest } from '../view-models';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		/** the scheme being changed; absent = a new one */
		scheme?: SchemeDetail;
		onCreated?: (schemeId: string) => void;
	};
	let { open = $bindable(false), onOpenChange, scheme, onCreated }: Props = $props();

	const create = createSchemeMutation();
	const update = updateSchemeMutation();
	useResetOnChange(() => open, create, update);
	const products = createProductPicker();
	const leads = createLeadPicker();

	async function onSubmit(v: SchemeForm) {
		if (scheme) {
			await update.mutateAsync({ id: scheme.id, req: toUpdateRequest(v) });
			return;
		}
		const made = await create.mutateAsync({
			name: v.name,
			product_id: v.product_id,
			buy_quantity: v.buy_quantity,
			free_quantity: v.free_quantity,
			applies_to: v.applies_to,
			customer_lead_ids:
				v.applies_to === 'customers' ? v.customers.map((c) => c.lead_id) : undefined,
			valid_from: v.valid_from,
			valid_to: v.valid_to || undefined
		});
		onCreated?.(made.id);
	}
</script>

<FormSheet
	bind:open
	{onOpenChange}
	title={scheme ? 'Edit scheme' : 'New scheme'}
	description="Free units are added to a quote line and billed at nothing."
	submitLabel={scheme ? 'Save scheme' : 'Create scheme'}
	schema={schemeFormSchema}
	initial={() => ({
		name: scheme?.name ?? '',
		product_id: scheme?.product_id ?? '',
		buy_quantity: scheme?.buy_quantity ?? 10,
		free_quantity: scheme?.free_quantity ?? 1,
		applies_to: scheme?.applies_to ?? 'all',
		customers: scheme?.customers.map((c) => ({ ...c })) ?? [],
		valid_from: scheme?.valid_from ?? '',
		valid_to: scheme?.valid_to,
		version: scheme?.version ?? 0
	})}
	{onSubmit}
	formId="scheme-form"
	validateOn="blur"
	errorLines={{
		409: 'Someone else changed this scheme. Close and open it again to edit the latest version.'
	}}
>
	{#snippet fields(form)}
		<TextField
			label="Name"
			name="name"
			required
			maxlength={100}
			bind:value={form.values.name}
			error={form.errors.name}
		/>
		{#if scheme}
			<p class="text-sm">Product: <strong>{scheme.product_name}</strong></p>
		{:else}
			<TypeaheadField
				picker={products}
				label="Product"
				name="product_id"
				placeholder="Type a name"
				value={form.values.product_id}
				onPick={(v) => (form.values.product_id = v)}
				required
				error={form.errors.product_id}
			/>
			<NumberInput
				label="Buy"
				name="buy_quantity"
				min={1}
				precision={0}
				bind:value={
					() => form.values.buy_quantity ?? null, (v) => (form.values.buy_quantity = v ?? 0)
				}
				error={form.errors.buy_quantity}
			/>
			<NumberInput
				label="Free"
				name="free_quantity"
				min={1}
				precision={0}
				bind:value={
					() => form.values.free_quantity ?? null, (v) => (form.values.free_quantity = v ?? 0)
				}
				error={form.errors.free_quantity}
			/>
			<DatePicker
				label="Starts"
				required
				bind:valueString={form.values.valid_from}
				error={form.errors.valid_from}
			/>
		{/if}
		<DatePicker
			label="Ends (optional)"
			bind:valueString={
				() => form.values.valid_to ?? '', (v) => (form.values.valid_to = v || undefined)
			}
			error={form.errors.valid_to}
		/>
		<Select
			label="Applies to"
			options={[
				{ value: 'all', label: 'All customers' },
				{ value: 'customers', label: 'Chosen customers' }
			]}
			bind:value={form.values.applies_to}
		/>
		{#if form.values.applies_to === 'customers'}
			<TypeaheadField
				picker={leads}
				label="Add a customer (a lead)"
				name="customers"
				placeholder="Type a name"
				onPick={(v) => {
					const name = leads.options.find((o) => o.value === v)?.label;
					if (name && !form.values.customers.some((c) => c.lead_id === v))
						form.values.customers = [...form.values.customers, { lead_id: v, name }];
				}}
				error={form.errors.customers}
			/>
			<ul class="flex flex-wrap gap-1" aria-label="Chosen customers">
				{#each form.values.customers as customer (customer.lead_id)}
					<li>
						<Button
							variant="secondary"
							size="sm"
							aria-label="Remove {customer.name}"
							onclick={() =>
								(form.values.customers = form.values.customers.filter(
									(c) => c.lead_id !== customer.lead_id
								))}
						>
							{customer.name} ✕
						</Button>
					</li>
				{/each}
			</ul>
		{/if}
	{/snippet}
</FormSheet>
