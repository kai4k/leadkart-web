<script lang="ts">
	/**
	 * Make a quotation for a lead, or revise a draft one. A quote can only be made on a lead the caller may read: Go
	 * answers 404 `lead_not_found` for any other, which the form shows as "lead not found".
	 */
	import { resolve } from '$app/paths';
	import { ApiError, ValidationError } from '#lib/api/errors.ts';
	import { onField, onLines } from '#lib/api/on-field.ts';
	import { FormSheet, NumberInput, TextareaField } from '#lib/components/form/index.ts';
	import TypeaheadField from '#lib/components/form/TypeaheadField.svelte';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { canSee, NAV_ROUTES } from '#lib/config/nav.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { createLeadPicker } from '#lib/features/leads/index.ts';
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

	// Go quotes nothing without the customer's state (GOR-I1) or the company's GSTIN (GOR-I2): each refusal says where
	// it is put right. A lead picked without a state says so before the quote is sent. Both follow the lead they are
	// about (FWR-M3): the picked lead's state is read when it is picked (the search's hits change as text is typed), and
	// a refusal remembers the lead it refused, so it does not follow the next one picked.
	const failure = $derived(quotation ? revise.error : create.error);
	const gstinMissing = $derived(
		failure instanceof ApiError && failure.code === 'company_gstin_missing'
	);
	// the company profile is the caller's own company's page and needs identity.tenants.view (FWR-M2)
	const mayRecordGstin = $derived(
		canSee(session.capabilities, NAV_ROUTES.tenantSettings, session.inTenantContext)
	);
	let refusedLead = $state<string | null>(null);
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
		try {
			// a revision is whole: the terms it carries are the quotation's current ones unless the person changed them
			if (quotation) {
				await revise.mutateAsync({ id: quotation.id, req });
				return;
			}
			const made = await create.mutateAsync({ customer_lead_id: v.customer_lead_id, ...req });
			onCreated?.(made.quotation_id);
		} catch (e) {
			if (e instanceof ValidationError && e.fields.customer_lead_id === 'customer_state_missing')
				refusedLead = quotation?.customer_lead_id ?? v.customer_lead_id;
			// longer terms than the customer's standard need `orders.credit.manage`: said on the terms field
			// and a product with no HSN (`items[i].product_id`) is said under the lines, with the line it is on
			throw onLines(onField(e, { credit_terms_need_manage: 'credit_terms_days' }), 'items');
		}
	}
</script>

<FormSheet
	bind:open
	onOpenChange={(o) => {
		if (!o) {
			customerId = '';
			refusedLead = null;
			pickedWithoutState = false;
		}
		onOpenChange(o);
	}}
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
		note: '',
		credit_terms_days: quotation?.credit_terms_days
	})}
	{onSubmit}
	formId="quotation-form"
	validateOn="blur"
	errorLines={{
		404: 'That lead was not found.',
		403: "You cannot quote longer terms than the customer's standard. Leave it blank, or ask accounts."
	}}
>
	{#snippet fields(form)}
		{#if gstinMissing}
			<p class="body-sm">
				{#if mayRecordGstin}
					<a class="link" href={resolve('/(app)/settings/tenant/statutory')}>
						Record the GSTIN in the company profile
					</a>
				{:else}
					Ask an administrator to record the GSTIN in the company profile.
				{/if}
			</p>
		{/if}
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
		{@const stateRefused = refusedLead !== null && refusedLead === customerLeadId}
		{#if customerLeadId && (stateRefused || (!quotation && pickedWithoutState))}
			<p class="body-sm" data-testid="customer-state-missing">
				{#if !stateRefused}This lead has no state yet, and GST is worked out from it.{/if}
				<a class="link" href={resolve('/(app)/leads/[id=uuid]', { id: customerLeadId })}>
					Open the lead to pick its state
				</a>
			</p>
		{/if}
		<QuoteLinesEditor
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
