<script lang="ts">
	/**
	 * Set one temperature on the ticked leads; a lead already at it, or lost or won, is skipped. The temperature starts
	 * empty: one nobody chose is not sent.
	 */
	import { Select } from '#lib/components/form/index.ts';
	import type { CommandIds } from '#lib/utils/command-ids.ts';
	import { plural } from '#lib/utils/format.ts';
	import { bulkTemperatureMutation } from '../queries';
	import { bulkTemperatureSchema, type BulkChangeResult } from '../schemas';
	import { TEMPERATURE_LABEL, TEMPERATURES } from '../view-models';
	import BulkChangeDialog from './BulkChangeDialog.svelte';

	type Props = {
		ids: readonly string[];
		commandIds: CommandIds;
		open: boolean;
		onOpenChange: (open: boolean) => void;
		onDone: (result: BulkChangeResult) => void;
	};
	let { ids, commandIds, open = $bindable(false), onOpenChange, onDone }: Props = $props();

	const mutation = bulkTemperatureMutation();
	const options = TEMPERATURES.map((value) => ({ value, label: TEMPERATURE_LABEL[value] }));
</script>

<BulkChangeDialog
	bind:open
	{onOpenChange}
	{onDone}
	{ids}
	{commandIds}
	{mutation}
	title="Change temperature"
	description={`Set one temperature on ${plural(ids.length, 'lead', 'leads')}. A lead that already has it is skipped.`}
	submitLabel="Change temperature"
	schema={bulkTemperatureSchema}
	initial={() => ({ temperature: '' }) as never}
	request={(v, leadIds) => ({ lead_ids: [...leadIds], temperature: v.temperature })}
	formId="bulk-temperature-form"
>
	{#snippet fields(form)}
		<Select
			label="Temperature"
			name="temperature"
			bind:value={form.values.temperature}
			{options}
			placeholder="Choose a temperature"
			required
			error={form.errors.temperature}
		/>
	{/snippet}
</BulkChangeDialog>
