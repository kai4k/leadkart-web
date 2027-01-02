<script lang="ts">
	/**
	 * The figures of a bill being entered: its lines, charges and TCS, and what Go works them out to while they are typed.
	 * No money is worked out here: every amount shown is Go's answer.
	 */
	import type { z } from 'zod';
	import {
		ApiError,
		MissingFieldError,
		ValidationError,
		describeError
	} from '#lib/api/api-errors.ts';
	import { describeMissing } from '#lib/components/feedback/missing-field-copy.ts';
	import { Button, DescriptionList } from '#lib/components/ui/index.ts';
	import { NumberInput, type LineColumn } from '#lib/components/form/index.ts';
	import LineItemsEditor from '#lib/components/form/LineItemsEditor.svelte';
	import { fieldErrorCopy } from '#lib/utils/field-error-copy.ts';
	import { formatMoney } from '#lib/utils/format.ts';
	import { GST_SLAB_OPTIONS } from '#lib/utils/gst-slabs.ts';
	import { createBillPreview } from '../bill-preview.svelte';
	import type { billFormSchema, BillChargeForm, BillLineForm } from '../schemas';
	import {
		BILL_CHARGE_LABEL,
		billAmountRows,
		billLeftOutText,
		newBillCharge,
		previewLineText,
		toBillPreviewBody
	} from '../view-models';

	type Props = {
		/** the form's own values: the fields here write into them */
		values: z.output<typeof billFormSchema>;
		errors: Readonly<Record<string, string | undefined>>;
		/** a held bill being entered again keeps its lines and quantities */
		held?: boolean;
	};
	let { values = $bindable(), errors, held = false }: Props = $props();

	const preview = createBillPreview(() => toBillPreviewBody(values));
	const amounts = $derived(preview.amounts);
	const failure = $derived(preview.failure);
	/** Go refused the figures themselves: only another entry changes that */
	const refused = $derived(failure instanceof ApiError && failure.status === 422);
	const fieldCodes = $derived(failure instanceof ValidationError ? failure.fields : {});

	/** a number field commits when left: while one is typed in, or holds no number, the answer is not for what is shown */
	let typing = $state(false);
	let unreadable = $state(false);
	const outdated = $derived(
		preview.stale || preview.pending || Boolean(failure) || typing || unreadable
	);
	/** the printed total is further from Go's figure than it allows: said before the save refuses it */
	const apart = $derived(!outdated && amounts?.invoice_total_within_tolerance === false);
	const leftOut = $derived(billLeftOutText(values));

	const reason = $derived.by(() => {
		if (!failure) return '';
		if (failure instanceof MissingFieldError) return `${describeMissing(failure.missing)}.`;
		const fields = Object.values(fieldCodes);
		return fields.length
			? [...new Set(fields.map(fieldErrorCopy))].join(' ')
			: describeError(failure);
	});

	// typing is heard from the events; the unreadable mark is watched itself: NumberInput sets it after the form has
	// seen the key or the focus leave, and the stepper or a removed line takes it away with no event of the field
	function watchTyping(node: HTMLElement) {
		const form = node.closest('form');
		if (!form) return;
		let field: Element | null = null;
		const marks = () => {
			if (field && !field.isConnected) field = null;
			typing = field !== null;
			unreadable = form.querySelector('[data-unreadable]') !== null;
		};
		const on = (e: Event) => {
			const target = e.target as Element;
			if (e.type === 'input' && target.matches('input[role="spinbutton"]')) field = target;
			else if (e.type === 'blur' && target === field) field = null;
			else if (e.type === 'keydown' && (e as KeyboardEvent).key === 'Enter') field = null;
			else return;
			marks();
		};
		const types = ['input', 'blur', 'keydown'];
		for (const type of types) form.addEventListener(type, on, true);
		const observer = new MutationObserver(marks);
		observer.observe(form, {
			subtree: true,
			childList: true,
			attributeFilter: ['data-unreadable']
		});
		marks();
		return () => {
			observer.disconnect();
			for (const type of types) form.removeEventListener(type, on, true);
		};
	}

	function lineFigures(line: BillLineForm): string | undefined {
		const text = previewLineText(amounts?.lines ?? [], line);
		return text && outdated ? `Out of date: ${text}` : text;
	}

	const COLUMNS: LineColumn<BillLineForm>[] = $derived([
		{ key: 'qty', label: 'Quantity billed', kind: 'integer', min: 1, readonly: held },
		{ key: 'rate_rupees', label: "Supplier's rate", kind: 'money', zeroIsBlank: true },
		// taken off in this order: trade, then scheme, then cash
		{
			key: 'trade_discount_pct',
			label: 'Trade discount',
			kind: 'percent',
			max: 100,
			zeroIsBlank: true
		},
		{ key: 'scheme_discount_rupees', label: 'Scheme discount', kind: 'money', zeroIsBlank: true },
		{
			key: 'cash_discount_pct',
			label: 'Cash discount',
			kind: 'percent',
			max: 100,
			zeroIsBlank: true
		}
	]);
	const CHARGE_COLUMNS: LineColumn<BillChargeForm>[] = [
		{
			key: 'kind',
			label: 'Kind',
			kind: 'select',
			options: Object.entries(BILL_CHARGE_LABEL).map(([value, label]) => ({ value, label }))
		},
		{
			key: 'gst_rate_slab',
			label: 'GST',
			kind: 'select',
			optional: true,
			options: [{ value: '', label: 'No GST' }, ...GST_SLAB_OPTIONS]
		},
		{ key: 'amount_rupees', label: 'Amount', kind: 'money', zeroIsBlank: true },
		{ key: 'label', label: 'Label', kind: 'text', optional: true, hint: 'Needed for Other' }
	];
</script>

<LineItemsEditor
	bind:lines={values.lines}
	columns={COLUMNS}
	removable={!held}
	label="Bill lines"
	title={(l) => l.label}
	sub={lineFigures}
	name="lines"
	{errors}
	fieldsPerRow={3}
	testId="bill-lines"
/>
<LineItemsEditor
	bind:lines={values.charges}
	columns={CHARGE_COLUMNS}
	label="Freight and other charges"
	title={(c) => BILL_CHARGE_LABEL[c.kind]}
	name="charges"
	{errors}
	testId="bill-charges"
>
	{#snippet adder()}
		<Button
			variant="secondary"
			size="sm"
			disabled={values.charges.length >= 10}
			onclick={() => (values.charges = [...values.charges, newBillCharge()])}
		>
			Add charge
		</Button>
	{/snippet}
</LineItemsEditor>
<NumberInput
	label="TCS"
	name="tcs_rupees"
	prefix="₹"
	min={0}
	precision={2}
	hint="Tax collected at source, as printed on the invoice"
	bind:value={() => values.tcs_rupees || null, (v) => (values.tcs_rupees = v ?? 0)}
	error={errors.tcs_rupees ??
		(fieldCodes.tcs_paise ? fieldErrorCopy(fieldCodes.tcs_paise) : undefined)}
/>
<span hidden {@attach watchTyping}></span>
{#if amounts || failure || preview.pending}
	<div class="stack" data-testid="bill-preview">
		<p class="text-muted-foreground text-sm" role="status">
			{#if refused}
				{amounts
					? 'Out of date: what is entered now cannot be totalled.'
					: 'These figures cannot be totalled yet.'}
				{reason}
				{#if amounts}These are the last totals worked out.{/if}
			{:else if failure}
				{amounts
					? 'Out of date: the new totals could not be fetched.'
					: 'The totals could not be fetched.'}
				{reason}
				{#if amounts}These are the last totals worked out.{/if}
			{:else if !amounts}
				Working out the totals…
			{:else if typing || unreadable}
				Out of date: the totals do not include what is being typed.
			{:else if preview.stale || preview.pending}
				Out of date: the totals are being worked out again.
			{:else if apart}
				The lines and GST come to {formatMoney(amounts.computed_total_paise)}. The total printed on
				the invoice must be within {formatMoney(amounts.invoice_total_tolerance_paise)} of that.
			{/if}
		</p>
		{#if failure && (!refused || failure instanceof MissingFieldError)}
			<Button variant="secondary" size="sm" class="self-start" onclick={preview.retry}>
				Try again
			</Button>
		{/if}
		{#if amounts}
			{#if leftOut}<p class="text-muted-foreground text-sm">{leftOut}</p>{/if}
			<DescriptionList items={billAmountRows(amounts)} />
		{/if}
	</div>
{/if}
