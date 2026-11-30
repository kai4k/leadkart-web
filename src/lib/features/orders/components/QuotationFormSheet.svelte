<script lang="ts">
	/**
	 * Make a quotation for a lead, or revise a draft one. A quote can only be made on a lead the caller may read: Go
	 * answers 404 `lead_not_found` for any other, which the form shows as "lead not found".
	 */
	import { Alert } from '#lib/components/ui/index.ts';
	import { Combobox, FormSheet, TextareaField } from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { createLeadPicker } from '#lib/features/leads/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import {
		createQuotationMutation,
		pricingRulesQuery,
		reviseQuotationMutation
	} from '../queries';
	import { createQuotationSchema, type QuotationDto, type QuotationLineForm } from '../schemas';
	import { itemToLineForm, lineFormToRequest, recordTitle } from '../view-models';
	import QuoteLinesEditor from './QuoteLinesEditor.svelte';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		/** the draft being revised; absent = a new quotation */
		quotation?: QuotationDto;
		onCreated?: (quotationId: string) => void;
	};
	let { open = $bindable(false), onOpenChange, quotation, onCreated }: Props = $props();

	const create = createQuotationMutation();
	const revise = reviseQuotationMutation();
	useResetOnChange(() => open, create, revise);
	const picker = createLeadPicker();
	// The caller's own rules (APR-I8): their limit on a new quote too, and a typed rate only where the company takes
	// one from them. Until they arrive, a revision uses the limit its quotation carries and no Rate field shows.
	const rules = pricingRulesQuery(() => open);
	const limitBps = $derived(rules.data?.limit_bps ?? quotation?.discount?.limit_bps);
	const mayTypeRate = $derived(
		session.can(P.ordersQuotationsOverrideRate) && rules.data?.rate_override_allowed === true
	);

	async function onSubmit(v: {
		customer_lead_id: string;
		items: QuotationLineForm[];
		note?: string;
	}) {
		const req = { items: v.items.map(lineFormToRequest), note: v.note || undefined };
		if (quotation) {
			await revise.mutateAsync({ id: quotation.id, req });
			return;
		}
		const made = await create.mutateAsync({ customer_lead_id: v.customer_lead_id, ...req });
		onCreated?.(made.quotation_id);
	}
</script>

<FormSheet
	bind:open
	{onOpenChange}
	size="lg"
	title={quotation ? 'Revise quotation' : 'New quotation'}
	description={quotation
		? `A new revision of revision ${quotation.revision_number}. The customer keeps the earlier ones on record.`
		: 'Quote a lead you may read. Approving the quotation makes the order.'}
	submitLabel={quotation ? 'Save revision' : 'Create quotation'}
	schema={createQuotationSchema}
	initial={() => ({
		customer_lead_id: quotation?.customer_lead_id ?? '',
		items: quotation ? quotation.items.map(itemToLineForm) : [],
		note: ''
	})}
	{onSubmit}
	formId="quotation-form"
	validateOn="blur"
	errorLines={{ 404: 'That lead was not found.' }}
>
	{#snippet fields(form)}
		{#if quotation}
			<p class="text-sm">Customer: <strong>{recordTitle(quotation)}</strong></p>
		{:else}
			<Combobox
				label="Customer (a lead)"
				name="customer_lead_id"
				placeholder="Type a name"
				options={picker.options}
				value={form.values.customer_lead_id}
				onValueChange={(v) => (form.values.customer_lead_id = v)}
				onInput={(q) => picker.setQuery(q)}
				loading={picker.loading}
				emptyState={picker.emptyState}
				required
				error={form.errors.customer_lead_id}
			/>
			{#if picker.failed}
				<Alert variant="destructive">The search could not be completed. Try again.</Alert>
			{/if}
		{/if}
		<QuoteLinesEditor
			bind:lines={form.values.items}
			error={form.errors.items as string | undefined}
			{limitBps}
			{mayTypeRate}
		/>
		<TextareaField
			label="Note (optional)"
			name="note"
			maxlength={1000}
			bind:value={() => form.values.note ?? '', (v) => (form.values.note = v)}
			error={form.errors.note}
		/>
	{/snippet}
</FormSheet>
