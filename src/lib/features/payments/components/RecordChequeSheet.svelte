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
	import { createCommandSubmit } from '#lib/api/command-submit.ts';
	import { ValidationError } from '#lib/api/api-errors.ts';
	import { createLeadPicker } from '#lib/features/leads/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import type { ChequeHandoff } from '#lib/utils/cheque-handoff.ts';
	import { formatDate, formatMoney } from '#lib/utils/format.ts';
	import { paiseToRupees, rupeesToPaise } from '#lib/utils/money.ts';
	import { createAllocation, readsOf } from '../allocation.svelte.ts';
	import { showsData } from '#lib/components/feedback/index.ts';
	import { onField } from '#lib/api/on-field.ts';
	import {
		customerChequesQuery,
		customerDuesQuery,
		recordChequeMutation,
		recordChequeSeriesMutation,
		tokenOrdersQuery
	} from '../queries';
	import { recordChequeFormSchema } from '../schemas';
	import { allocationTargets, chequeSeries, MAX_SERIES, promisedByOrder } from '../view-models';
	import AllocationLines from './AllocationLines.svelte';

	// Go's refusals that carry a code and no field list, shown on the field they are about
	const FIELD_OF_CODE = { invalid_date: 'received_on', cheque_duplicate: 'number' } as const;

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		/** The customer, order and amount the cheque is for, when it was opened from a payment or an invoice. */
		prefill?: ChequeHandoff | null;
	};
	let { open = $bindable(false), onOpenChange, prefill = null }: Props = $props();

	const record = recordChequeMutation();
	const recordSet = recordChequeSeriesMutation();
	useResetOnChange(() => open, record, recordSet);
	const submitCheque = createCommandSubmit(record, () => open);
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
	const read = readsOf(dues, tokens, others);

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
		count: 1,
		notes: ''
	})}
	onSubmit={async (v) => {
		const shared = {
			customer_lead_id: v.customer_lead_id,
			drawee_bank: v.drawee_bank,
			drawee_ifsc: v.drawee_ifsc || undefined,
			drawer_name: v.drawer_name,
			received_on: v.received_on || undefined,
			notes: v.notes || undefined
		};
		try {
			if (v.count > 1) {
				// a post-dated set goes whole, in one transaction: any refused cheque refuses all of them
				const cheques = chequeSeries(
					{
						number: v.number,
						cheque_date: v.cheque_date,
						amount_paise: rupeesToPaise(v.amount_rupees)
					},
					v.count
				);
				if (cheques.length === 0) {
					throw new ValidationError({ count: 'form.errors.chequeSetRunsOut' }, 422);
				}
				await recordSet.mutateAsync({ req: { ...shared, cheques } });
				return;
			}
			if (!showsData(read)) {
				throw new ValidationError({ allocations: 'form.errors.duesNotRead' }, 422);
			}
			if (allocation.over) {
				throw new ValidationError({ amount_rupees: 'form.errors.allocationOver' }, 422);
			}
			await submitCheque({
				req: {
					...shared,
					number: v.number,
					amount_paise: rupeesToPaise(v.amount_rupees),
					cheque_date: v.cheque_date,
					allocations: allocation.lines
						.filter((l) => l.amount_paise > 0)
						.map((l) => ({ order_id: l.order_id, amount_paise: l.amount_paise }))
				}
			});
		} catch (e) {
			throw onField(e, FIELD_OF_CODE);
		}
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
			name="received_on"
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
			hint={(form.values.count ?? 1) > 1 ? 'Each cheque of the set is for this amount.' : undefined}
			required
			error={form.errors.amount_rupees}
		/>
		<NumberInput
			label="Cheques in the set"
			name="count"
			min={1}
			max={MAX_SERIES}
			precision={0}
			hint="One for a single cheque. For post-dated cheques of one drawer: numbered on from this one, one a month from its date."
			bind:value={() => form.values.count ?? 1, (v) => (form.values.count = v ?? 1)}
			error={form.errors.count}
		/>

		{#if (form.values.count ?? 1) > 1}
			{@const set = chequeSeries(
				{
					number: form.values.number ?? '',
					cheque_date: form.values.cheque_date ?? '',
					amount_paise: rupeesToPaise(form.values.amount_rupees ?? 0)
				},
				form.values.count ?? 1
			)}
			<section class="stack stack-tight" aria-label="The cheques of the set" data-testid="series">
				<h3 class="h6">The set</h3>
				{#each set as c (c.number)}
					<p class="text-meta" data-testid="series-cheque">
						{c.number} · {formatDate(c.cheque_date)} · {formatMoney(c.amount_paise)}
					</p>
				{:else}
					<p class="text-muted-foreground text-sm">
						Type the first cheque's number and date to see the set.
					</p>
				{/each}
				<p class="text-muted-foreground text-meta">
					They are logged unallocated. Allocate each to what it pays from its own page.
				</p>
			</section>
		{:else if leadId}
			<AllocationLines {allocation} total_paise={cheque_paise} {read} errors={form.errors} />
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
