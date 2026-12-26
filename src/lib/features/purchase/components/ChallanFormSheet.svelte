<script lang="ts">
	/**
	 * Send packing material to a job worker under a delivery challan. The material leaves your stock and stays yours: the
	 * challan is open until the worker returns it or reports it consumed, and the goods must come back within one year
	 * (three for capital goods) or the return is reported as a supply. Go keeps the balance per worker for the ITC-04.
	 */
	import { createCommandSubmit } from '#lib/api/command-submit.ts';
	import {
		DatePicker,
		FormSheet,
		TextareaField,
		type LineColumn
	} from '#lib/components/form/index.ts';
	import LineItemsEditor from '#lib/components/form/LineItemsEditor.svelte';
	import MissingFieldNote, { saidByNote } from '#lib/components/feedback/MissingFieldNote.svelte';
	import { onField } from '#lib/api/on-field.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { sendChallanMutation } from '../queries';
	import { challanFormSchema, type ChallanLineForm } from '../schemas';
	import { todayIso, toChallanBody } from '../view-models';
	import ItemAdder from './ItemAdder.svelte';
	import SupplierSelect from './SupplierSelect.svelte';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		onCreated?: (id: string) => void;
	};
	let { open = $bindable(false), onOpenChange, onCreated }: Props = $props();

	const send = sendChallanMutation();
	useResetOnChange(() => open, send);
	const submit = createCommandSubmit(send, () => open);

	const COLUMNS: LineColumn<ChallanLineForm>[] = [
		{ key: 'qty_sent', label: 'Quantity sent', kind: 'integer', min: 1 },
		{
			key: 'value_rupees',
			label: 'Value of the goods',
			kind: 'money',
			hint: 'For the ITC-04 return'
		}
	];
</script>

<FormSheet
	bind:open
	{onOpenChange}
	size="lg"
	title="Send to job worker"
	description="Makes a delivery challan and takes the material out of your stock."
	submitLabel="Send material"
	schema={challanFormSchema}
	initial={() => ({ job_worker_id: '', challan_date: todayIso(), purpose: '', lines: [] })}
	onSubmit={async (v) => {
		try {
			const made = await submit({ body: toChallanBody(v) });
			if (made) onCreated?.(made.id);
		} catch (e) {
			throw onField(e, { date_in_future: 'challan_date' });
		}
	}}
	says={saidByNote}
	formId="job-work-challan-form"
	validateOn="blur"
	errorLines={{
		409: 'More material is being sent than you hold in stock.',
		404: 'That job worker or material was not found.'
	}}
>
	{#snippet fields(form)}
		<!-- a worker without a state is refused (422 missing_field): the note names it and leads to the supplier -->
		<MissingFieldNote
			error={send.error}
			caps={session.capabilities}
			inTenantContext={session.inTenantContext}
		/>
		<SupplierSelect
			label="Job worker"
			value={form.values.job_worker_id}
			onChange={(id) => (form.values.job_worker_id = id)}
			error={form.errors.job_worker_id}
		/>
		<DatePicker
			label="Challan date"
			required
			bind:valueString={form.values.challan_date}
			error={form.errors.challan_date}
		/>
		<TextareaField
			label="Purpose"
			hint="For example: printing, packing"
			name="purpose"
			maxlength={500}
			bind:value={form.values.purpose}
			error={form.errors.purpose}
		/>
		<LineItemsEditor
			bind:lines={form.values.lines}
			columns={COLUMNS}
			label="Material sent"
			title={(l) => l.label}
			name="lines"
			errors={form.errors}
			testId="challan-lines"
		>
			{#snippet adder()}
				<ItemAdder
					kinds="material"
					onPick={(item) => {
						if (form.values.lines.some((l) => l.material_id === item.id)) return;
						form.values.lines = [
							...form.values.lines,
							{ material_id: item.id, label: item.label, qty_sent: 1, value_rupees: 0 }
						];
					}}
				/>
			{/snippet}
		</LineItemsEditor>
	{/snippet}
</FormSheet>
