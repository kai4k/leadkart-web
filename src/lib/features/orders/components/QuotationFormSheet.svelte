<script lang="ts">
	/**
	 * Make a quotation for a lead, or revise a draft one. A quote can only be made on a lead the caller may read: Go
	 * answers 404 `lead_not_found` for any other, which the form shows as "lead not found".
	 */
	import { resolve } from '$app/paths';
	import { MissingFieldError, type MissingField } from '#lib/api/api-errors.ts';
	import { onField, onLines } from '#lib/api/on-field.ts';
	import { FormSheet, NumberInput, TextareaField } from '#lib/components/form/index.ts';
	import { Button } from '#lib/components/ui/index.ts';
	import TypeaheadField from '#lib/components/form/TypeaheadField.svelte';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { createLeadPicker } from '#lib/features/leads/index.ts';
	import MissingFieldNote, { saidByNote } from '#lib/components/feedback/MissingFieldNote.svelte';
	import {
		createQuotationMutation,
		customerAccountQuery,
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
	const leadPicker = createLeadPicker({ withState: true });
	// The caller's own rules (APR-I8): their limit on a new quote too, and a typed rate only where the company takes
	// one from them. Until they arrive, a revision uses the limit its quotation carries and no Rate field shows.
	const rules = pricingRulesQuery(() => open);
	const limitBps = $derived(rules.data?.limit_bps ?? quotation?.discount?.limit_bps);
	const mayTypeRate = $derived(
		session.can(P.ordersQuotationsOverrideRate) && rules.data?.rate_override_allowed === true
	);

	// the customer's standard terms, as the hint under the field: read only by a caller who may read payments
	let customerId = $state('');
	const account = customerAccountQuery(
		() => quotation?.customer_lead_id ?? customerId,
		() => open && session.canAny(P.ordersPaymentsRead)
	);
	const standardHint = $derived(
		account.data
			? `${account.data.customer_name || 'The customer'}'s standard is ${account.data.effective_terms_days} days. Blank quotes the standard.`
			: "Blank quotes the customer's standard terms."
	);

	// Go quotes nothing a record it needs misses a field for (422 `missing_field`): the customer's state (GOR-I1), the
	// company's GSTIN (GOR-I2), a medicine's HSN or GST rate, a batch's MRP. The refusal names the record and the field,
	// and says where it is put right. A lead picked without a state says so before the quote is sent. Both follow the
	// lead they are about (FWR-M3): the picked lead's state is read when it is picked (the search's hits change as text is
	// typed), and a refusal about a customer names the lead it refused, so it does not follow the next one picked.
	let refused = $state<MissingField | null>(null);
	let pickedWithoutState = $state(false);

	async function onSubmit(v: {
		customer_lead_id: string;
		items: QuotationLineForm[];
		note?: string;
		credit_terms_days?: number;
	}) {
		const req = {
			items: v.items.map(lineFormToRequest),
			note: v.note || undefined,
			credit_terms_days: v.credit_terms_days
		};
		refused = null;
		try {
			// a revision is whole: the terms it carries are the quotation's current ones unless the person changed them
			if (quotation) {
				await revise.mutateAsync({ id: quotation.id, req });
				return;
			}
			const made = await create.mutateAsync({ customer_lead_id: v.customer_lead_id, ...req });
			onCreated?.(made.quotation_id);
		} catch (e) {
			if (e instanceof MissingFieldError) refused = e.missing;
			// longer terms than the customer's standard need `orders.credit.manage`: said on the terms field
			// and a refused line (`items[i]`) is said under the lines; one that misses a field stays a MissingFieldError,
			// so the note above says it once (`says={saidByNote}`)
			throw onLines(onField(e, { credit_terms_need_manage: 'credit_terms_days' }), 'items');
		}
	}
</script>

<FormSheet
	bind:open
	onOpenChange={(o) => {
		if (!o) {
			customerId = '';
			refused = null;
			pickedWithoutState = false;
		}
		onOpenChange(o);
	}}
	size="lg"
	title={quotation ? 'Revise quotation' : 'New quotation'}
	description={quotation
		? `Makes a new revision after revision ${quotation.revision_number}. The customer keeps the earlier ones on record.`
		: 'Quote a lead you can see. Approving the quotation makes the order.'}
	submitLabel={quotation ? 'Save revision' : 'Create quotation'}
	schema={createQuotationSchema}
	initial={() => ({
		customer_lead_id: quotation?.customer_lead_id ?? '',
		items: quotation ? quotation.items.map(itemToLineForm) : [],
		note: '',
		credit_terms_days: quotation?.credit_terms_days
	})}
	{onSubmit}
	says={saidByNote}
	formId="quotation-form"
	validateOn="blur"
	errorLines={{
		404: 'That lead was not found.',
		403: "You cannot quote longer terms than the customer's standard. Leave it blank, or ask accounts."
	}}
>
	{#snippet fields(form)}
		{#if quotation}
			<p class="text-sm">Customer: <strong>{recordTitle(quotation)}</strong></p>
		{:else}
			<TypeaheadField
				picker={leadPicker}
				label="Customer (a lead)"
				name="customer_lead_id"
				placeholder="Type a name"
				value={form.values.customer_lead_id}
				onPick={(v) => {
					form.values.customer_lead_id = v;
					customerId = v;
					pickedWithoutState = leadPicker.hits.some((l) => l.id === v && !l.state_code);
				}}
				required
				error={form.errors.customer_lead_id}
			/>
		{/if}
		{@const customerLeadId = quotation?.customer_lead_id ?? form.values.customer_lead_id}
		<!-- a refusal about a customer holds while that customer is the one picked -->
		{#if refused && (refused.kind !== 'customer' || refused.record_id === customerLeadId)}
			<MissingFieldNote
				missing={refused}
				caps={session.capabilities}
				inTenantContext={session.inTenantContext}
			/>
		{:else if customerLeadId && !quotation && pickedWithoutState}
			<p class="body-sm" data-testid="customer-state-missing">
				This lead has no state yet, and GST is worked out from it.
				<Button
					variant="link"
					size="sm"
					href={resolve('/(app)/leads/[id=uuid]', { id: customerLeadId })}
				>
					Open the lead to pick its state
				</Button>
			</p>
		{/if}
		<QuoteLinesEditor
			{customerLeadId}
			bind:lines={form.values.items}
			errors={form.errors}
			{limitBps}
			{mayTypeRate}
		/>
		<NumberInput
			label="Credit terms (days, optional)"
			name="credit_terms_days"
			min={0}
			max={365}
			precision={0}
			hint={standardHint}
			bind:value={
				() => form.values.credit_terms_days ?? null,
				(v) => (form.values.credit_terms_days = v ?? undefined)
			}
			error={form.errors.credit_terms_days}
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
