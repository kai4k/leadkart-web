<script lang="ts">
	/**
	 * Log a cheque, the day it arrives: the ONE cheque form (the Payments app's button and the hand-off from "record a
	 * payment" both open it). Pick the customer (any customer the person holds), type the cheque, and the amount is
	 * allocated to what that customer owes, oldest due date first, then to the orders still waiting for their token. A
	 * cheque that is for one invoice opens with that invoice first. Every line can be changed by hand; what is not
	 * allocated stays on the cheque. A cheque is not money until it clears: until then the invoices show it as promised.
	 */
	import { untrack } from 'svelte';
	import {
		Combobox,
		DatePicker,
		FormSheet,
		NumberInput,
		TextareaField,
		TextField
	} from '#lib/components/form/index.ts';
	import { Alert } from '#lib/components/ui/index.ts';
	import { ValidationError } from '#lib/api/errors.ts';
	import { createLeadPicker } from '#lib/features/leads/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import type { ChequeHandoff } from '#lib/utils/cheque-handoff.ts';
	import { formatMoney } from '#lib/utils/format.ts';
	import { paiseToRupees, rupeesToPaise } from '#lib/utils/money.ts';
	import { createAllocation } from '../allocation.svelte.ts';
	import {
		customerChequesQuery,
		customerDuesQuery,
		recordChequeMutation,
		tokenOrdersQuery
	} from '../queries';
	import { recordChequeFormSchema } from '../schemas';
	import { allocationTargets, promisedByOrder } from '../view-models';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		/** The customer, order and amount the cheque is for, when it was opened from a payment or an invoice. */
		prefill?: ChequeHandoff | null;
	};
	let { open = $bindable(false), onOpenChange, prefill = null }: Props = $props();

	const record = recordChequeMutation();
	useResetOnChange(() => open, record);
	const picker = createLeadPicker();

	let leadId = $state('');
	let cheque_paise = $state(0);
	// each opening starts from what it was opened for (nothing, or a customer and an amount)
	$effect.pre(() => {
		if (!open) return;
		untrack(() => {
			leadId = prefill?.customer_lead_id ?? '';
			cheque_paise = prefill?.amount_paise ?? 0;
		});
	});

	const dues = customerDuesQuery(() => leadId);
	const tokens = tokenOrdersQuery(() => leadId);
	const others = customerChequesQuery(() => leadId);
	const targets = $derived(
		allocationTargets(dues.data ?? [], tokens.data ?? [], {
			first: prefill?.order_id,
			promised: promisedByOrder(others.data ?? [])
		})
	);
	const allocation = createAllocation({ targets: () => targets, amount: () => cheque_paise });
	const reading = $derived(dues.isPending || tokens.isPending || others.isPending);

	function reset() {
		leadId = '';
		cheque_paise = 0;
		allocation.reset();
	}
</script>

<FormSheet
	bind:open
	onOpenChange={(o) => {
		if (!o) reset();
		onOpenChange(o);
	}}
	title="Log a cheque"
	description="A cheque is not money until it clears. It shows on the customer's invoices as promised."
	submitLabel="Log cheque"
	schema={recordChequeFormSchema}
	initial={() => ({
		customer_lead_id: prefill?.customer_lead_id ?? '',
		number: '',
		drawee_bank: '',
		drawee_ifsc: '',
		drawer_name: '',
		amount_rupees: prefill?.amount_paise ? paiseToRupees(prefill.amount_paise) : 0,
		cheque_date: '',
		received_on: '',
		notes: ''
	})}
	onSubmit={async (v) => {
		if (allocation.over) {
			throw new ValidationError(
				{ amount_rupees: 'The lines add up to more than the cheque.' },
				422
			);
		}
		await record.mutateAsync({
			req: {
				customer_lead_id: v.customer_lead_id,
				number: v.number,
				drawee_bank: v.drawee_bank,
				drawee_ifsc: v.drawee_ifsc || undefined,
				drawer_name: v.drawer_name,
				amount_paise: rupeesToPaise(v.amount_rupees),
				cheque_date: v.cheque_date,
				received_on: v.received_on || undefined,
				notes: v.notes || undefined,
				allocations: allocation.lines
					.filter((l) => l.amount_paise > 0)
					.map((l) => ({ order_id: l.order_id, amount_paise: l.amount_paise }))
			}
		});
	}}
	formId="record-cheque-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<Combobox
			label="Customer"
			name="customer_lead_id"
			placeholder="Type a name"
			options={picker.options}
			value={form.values.customer_lead_id}
			selectedLabel={prefill?.customer_name}
			onValueChange={(v) => {
				form.values.customer_lead_id = v;
				leadId = v;
				allocation.reset();
			}}
			onInput={(q) => picker.setQuery(q)}
			loading={picker.loading}
			emptyState={picker.emptyState}
			required
			error={form.errors.customer_lead_id}
		/>
		{#if picker.failed}
			<Alert variant="destructive">The search could not be completed. Try again.</Alert>
		{/if}
		<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
			<TextField
				label="Cheque number"
				name="number"
				inputmode="numeric"
				maxlength={6}
				required
				bind:value={() => form.values.number ?? '', (v) => (form.values.number = v)}
				error={form.errors.number}
			/>
			<DatePicker
				label="Cheque date"
				hint="A date ahead is a post-dated cheque."
				required
				valueString={form.values.cheque_date ?? ''}
				onValueStringChange={(v) => (form.values.cheque_date = v)}
				error={form.errors.cheque_date}
			/>
		</div>
		<DatePicker
			label="Received on"
			hint="Leave blank when it came today."
			valueString={form.values.received_on ?? ''}
			onValueStringChange={(v) => (form.values.received_on = v)}
			error={form.errors.received_on}
		/>
		<TextField
			label="Bank"
			name="drawee_bank"
			maxlength={100}
			required
			bind:value={() => form.values.drawee_bank ?? '', (v) => (form.values.drawee_bank = v)}
			error={form.errors.drawee_bank}
		/>
		<TextField
			label="IFSC (optional)"
			name="drawee_ifsc"
			maxlength={11}
			bind:value={
				() => form.values.drawee_ifsc ?? '', (v) => (form.values.drawee_ifsc = v.toUpperCase())
			}
			error={form.errors.drawee_ifsc}
		/>
		<TextField
			label="Drawn by"
			name="drawer_name"
			maxlength={150}
			required
			bind:value={() => form.values.drawer_name ?? '', (v) => (form.values.drawer_name = v)}
			error={form.errors.drawer_name}
		/>
		<NumberInput
			label="Amount"
			name="amount_rupees"
			prefix="₹"
			min={0}
			precision={2}
			bind:value={
				() => form.values.amount_rupees || null,
				(v) => {
					form.values.amount_rupees = v ?? 0;
					cheque_paise = rupeesToPaise(v ?? 0);
				}
			}
			required
			error={form.errors.amount_rupees}
		/>

		{#if leadId}
			<section
				class="stack stack-tight"
				aria-label="What this cheque pays"
				data-testid="allocations"
			>
				<h3 class="h6">What it pays</h3>
				{#if reading}
					<p class="text-muted-foreground text-sm">Reading what this customer owes...</p>
				{:else if allocation.lines.length === 0}
					<p class="text-muted-foreground text-sm">
						Nothing is owed and no order waits for its token. The cheque is kept unallocated.
					</p>
				{:else}
					<p class="text-muted-foreground text-meta">
						Oldest first. Change a line to split it differently.
					</p>
					{#each allocation.lines as l (l.order_id)}
						<NumberInput
							label={`${l.label} (owes ${formatMoney(l.owed_paise)})`}
							name={`allocation-${l.order_id}`}
							prefix="₹"
							min={0}
							max={paiseToRupees(l.owed_paise)}
							precision={2}
							bind:value={
								() => (l.amount_paise ? paiseToRupees(l.amount_paise) : null),
								(v) => allocation.edit(l, v === null ? 0 : rupeesToPaise(v))
							}
						/>
					{/each}
					<p class="text-meta" data-testid="allocation-total">
						{formatMoney(allocation.allocated)} of {formatMoney(cheque_paise)} allocated{cheque_paise >
						allocation.allocated
							? `, ${formatMoney(cheque_paise - allocation.allocated)} stays on the cheque`
							: ''}.
					</p>
					{#if allocation.over}
						<Alert variant="destructive">The lines add up to more than the cheque.</Alert>
					{/if}
				{/if}
			</section>
		{/if}

		<TextareaField
			label="Notes"
			name="notes"
			maxlength={500}
			bind:value={() => form.values.notes ?? '', (v) => (form.values.notes = v)}
			error={form.errors.notes}
		/>
	{/snippet}
</FormSheet>
