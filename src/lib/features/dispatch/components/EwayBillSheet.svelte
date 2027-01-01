<script lang="ts">
	/**
	 * The e-way bill of a consignment, typed as the government portal generated it (LeadKart does not generate it). Saving
	 * again replaces it. Go normalises the codes and decides what is refused.
	 */
	import { DatePicker, FormSheet, TextField } from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { businessDay } from '#lib/utils/business-time.ts';
	import { recordEwayBillMutation } from '../queries';
	import { recordEwayBillSchema, type ConsignmentNote } from '../schemas';

	let {
		id,
		note,
		open = $bindable(false),
		onOpenChange
	}: {
		id: string;
		note?: ConsignmentNote;
		open?: boolean;
		onOpenChange: (open: boolean) => void;
	} = $props();

	const record = recordEwayBillMutation();
	useResetOnChange(() => open, record);

	const initial = () => ({
		number: note?.eway_bill?.number ?? '',
		date: note?.eway_bill?.date ?? businessDay(new Date()),
		valid_until: note?.eway_bill?.valid_until ?? '',
		vehicle_number: note?.eway_bill?.vehicle_number ?? '',
		transporter_id: note?.eway_bill?.transporter_id ?? '',
		transporter_name: note?.eway_bill?.transporter_name ?? ''
	});
</script>

<FormSheet
	bind:open
	{onOpenChange}
	size="md"
	title="E-way bill"
	description="As generated on the e-way bill portal."
	submitLabel="Save"
	schema={recordEwayBillSchema}
	{initial}
	onSubmit={async (v) => {
		await record.mutateAsync({
			id,
			body: {
				number: v.number,
				date: v.date,
				valid_until: v.valid_until,
				vehicle_number: v.vehicle_number || undefined,
				transporter_id: v.transporter_id || undefined,
				transporter_name: v.transporter_name || undefined
			}
		});
	}}
	formId="eway-bill-form"
	validateOn="blur"
	errorLines={{
		403: "You don't have permission to record this e-way bill.",
		422: 'This e-way bill is refused. Check its number, and that it is not dated in the future or already run out.',
		404: "This consignment note isn't in your view any more."
	}}
>
	{#snippet fields(form)}
		<TextField
			label="E-way bill number"
			name="number"
			bind:value={form.values.number}
			error={form.errors.number}
			inputmode="numeric"
			maxlength={14}
			required
		/>
		<DatePicker
			label="Bill date"
			name="date"
			required
			valueString={form.values.date}
			onValueStringChange={(v) => (form.values.date = v)}
			error={form.errors.date}
		/>
		<DatePicker
			label="Valid until"
			name="valid_until"
			required
			valueString={form.values.valid_until}
			onValueStringChange={(v) => (form.values.valid_until = v)}
			error={form.errors.valid_until}
		/>
		<TextField
			label="Vehicle number"
			name="vehicle_number"
			bind:value={form.values.vehicle_number}
			error={form.errors.vehicle_number}
			maxlength={20}
		/>
		<TextField
			label="Transporter ID"
			name="transporter_id"
			bind:value={form.values.transporter_id}
			error={form.errors.transporter_id}
			maxlength={20}
		/>
		<TextField
			label="Transporter name"
			name="transporter_name"
			bind:value={form.values.transporter_name}
			error={form.errors.transporter_name}
			maxlength={120}
		/>
	{/snippet}
</FormSheet>
