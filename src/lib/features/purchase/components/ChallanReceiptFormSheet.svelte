<script lang="ts">
	/**
	 * Record what a job worker sent back against a challan: per line, the quantity returned and the quantity the worker
	 * reports consumed in the work. Together they cannot pass what is still out. The finished goods that came back can be
	 * noted, for the ITC-04 table 5A.
	 */
	import { createCommandSubmit } from '#lib/api/command-submit.ts';
	import {
		DatePicker,
		FormSheet,
		NumberInput,
		TextField,
		type LineColumn
	} from '#lib/components/form/index.ts';
	import LineItemsEditor from '#lib/components/form/LineItemsEditor.svelte';
	import { onField } from '#lib/api/on-field.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { receiveChallanMutation } from '../queries';
	import { challanReceiptFormSchema, type Challan, type ChallanReceiptLineForm } from '../schemas';
	import { challanReceiptLines, todayIso, toChallanReceiptBody } from '../view-models';

	type Props = { open: boolean; onOpenChange: (open: boolean) => void; challan: Challan };
	let { open = $bindable(false), onOpenChange, challan }: Props = $props();

	const receive = receiveChallanMutation();
	useResetOnChange(() => open, receive);
	const submit = createCommandSubmit(receive, () => open);

	const COLUMNS: LineColumn<ChallanReceiptLineForm>[] = [
		{ key: 'qty_returned', label: 'Returned', kind: 'integer' },
		{ key: 'qty_consumed', label: 'Consumed', kind: 'integer' }
	];
</script>

<FormSheet
	bind:open
	{onOpenChange}
	title="Receive from job worker"
	description="What {challan.job_worker_name} sent back against {challan.number}."
	submitLabel="Record receipt"
	schema={challanReceiptFormSchema}
	initial={() => ({
		received_on: todayIso(),
		challan_ref: '',
		fg_description: '',
		fg_qty: 0,
		lines: challanReceiptLines(challan)
	})}
	onSubmit={async (v) => {
		try {
			await submit({ id: challan.id, body: toChallanReceiptBody(v) });
		} catch (e) {
			throw onField(e, { date_in_future: 'received_on' });
		}
	}}
	formId="job-work-receipt-form"
	validateOn="blur"
	errorLines={{ 409: 'More is being received than is still out with the worker.' }}
>
	{#snippet fields(form)}
		<div class="grid grid-cols-2 gap-3">
			<DatePicker
				label="Received on"
				required
				bind:valueString={form.values.received_on}
				error={form.errors.received_on}
			/>
			<TextField
				label="Worker's challan no."
				name="challan_ref"
				maxlength={100}
				bind:value={form.values.challan_ref}
				error={form.errors.challan_ref}
			/>
			<TextField
				label="Finished goods"
				name="fg_description"
				maxlength={200}
				bind:value={form.values.fg_description}
				error={form.errors.fg_description}
			/>
			<NumberInput
				label="Finished quantity"
				name="fg_qty"
				min={0}
				bind:value={() => form.values.fg_qty, (v) => (form.values.fg_qty = v ?? 0)}
				error={form.errors.fg_qty}
			/>
		</div>
		<LineItemsEditor
			bind:lines={form.values.lines}
			columns={COLUMNS}
			label="Material received"
			title={(l) => l.label}
			sub={(l) => `Line ${l.line_no}`}
			removable={false}
			name="lines"
			errors={form.errors}
			testId="challan-receipt-lines"
		/>
	{/snippet}
</FormSheet>
