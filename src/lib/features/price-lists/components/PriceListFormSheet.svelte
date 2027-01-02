<script lang="ts">
	/** A new price list (blank or a copy of another), or a change of one. A started list takes a new end date only. */
	import { DatePicker, FormSheet, Select, TextField } from '#lib/components/form/index.ts';
	import TypeaheadField from '#lib/components/form/TypeaheadField.svelte';
	import { createLeadPicker } from '#lib/features/leads/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { createPriceListMutation, updatePriceListMutation } from '../queries';
	import { priceListFormSchema, type PriceListDetail, type PriceListForm } from '../schemas';
	import { PRICE_TIERS } from '../view-models';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		/** the list being changed; absent = a new one */
		priceList?: PriceListDetail;
		/** the list a new one starts from: its tier, customer and rates */
		copyOf?: PriceListDetail;
		onCreated?: (listId: string) => void;
	};
	let { open = $bindable(false), onOpenChange, priceList, copyOf, onCreated }: Props = $props();

	const create = createPriceListMutation();
	const update = updatePriceListMutation();
	useResetOnChange(() => open, create, update);
	const leads = createLeadPicker();
	const source = $derived(priceList ?? copyOf);

	async function onSubmit(v: PriceListForm) {
		if (priceList) {
			await update.mutateAsync({
				id: priceList.id,
				req: {
					...(!priceList.started && { name: v.name, valid_from: v.valid_from }),
					valid_to: v.valid_to ?? '',
					expected_version: v.version
				}
			});
			return;
		}
		const made = await create.mutateAsync({
			name: v.name,
			tier: v.tier,
			customer_lead_id: v.tier === 'party' ? v.customer_lead_id : undefined,
			valid_from: v.valid_from,
			valid_to: v.valid_to || undefined,
			copy_from_id: copyOf?.id
		});
		onCreated?.(made.id);
	}
</script>

<FormSheet
	bind:open
	{onOpenChange}
	title={priceList ? 'Edit price list' : copyOf ? `Copy of ${copyOf.name}` : 'New price list'}
	description="A list is used only after it is activated."
	submitLabel={priceList ? 'Save price list' : 'Create price list'}
	schema={priceListFormSchema}
	initial={() => ({
		name: source?.name ?? '',
		tier: source?.tier ?? 'ptr',
		customer_lead_id: source?.customer_lead_id ?? '',
		valid_from: priceList?.valid_from ?? '',
		valid_to: priceList?.valid_to,
		version: priceList?.version ?? 0
	})}
	{onSubmit}
	formId="price-list-form"
	validateOn="blur"
	errorLines={{
		409: 'The list was changed, has started, or overlaps another active list. Close it and look again.'
	}}
>
	{#snippet fields(form)}
		{#if !priceList?.started}
			<TextField
				label="Name"
				name="name"
				required
				maxlength={100}
				bind:value={form.values.name}
				error={form.errors.name}
			/>
		{/if}
		{#if !priceList && !copyOf}
			<Select
				label="Prices"
				options={Object.entries(PRICE_TIERS).map(([value, label]) => ({ value, label }))}
				bind:value={form.values.tier}
			/>
			{#if form.values.tier === 'party'}
				<TypeaheadField
					picker={leads}
					label="Customer (a lead)"
					name="customer_lead_id"
					placeholder="Type a name"
					value={form.values.customer_lead_id}
					onPick={(v) => (form.values.customer_lead_id = v)}
					required
					error={form.errors.customer_lead_id}
				/>
			{/if}
		{/if}
		{#if !priceList?.started}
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
	{/snippet}
</FormSheet>
