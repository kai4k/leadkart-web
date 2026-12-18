<script lang="ts">
	/** Set one temperature on the ticked leads; a lead already at it, or lost or won, is skipped and stays ticked. */
	import { FormDialog, Select } from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { plural } from '#lib/utils/format.ts';
	import { bulkTemperatureMutation } from '../queries';
	import { bulkTemperatureSchema, type BulkChangeResult } from '../schemas';
	import { TEMPERATURE_LABEL, TEMPERATURES } from '../view-models';

	type Props = {
		ids: readonly string[];
		open: boolean;
		onOpenChange: (open: boolean) => void;
		onDone: (result: BulkChangeResult) => void;
	};
	let { ids, open = $bindable(false), onOpenChange, onDone }: Props = $props();

	const mutation = bulkTemperatureMutation();
	useResetOnChange(() => open, mutation);
	let commandId = $state(crypto.randomUUID());
	$effect(() => {
		if (open) commandId = crypto.randomUUID();
	});
	const options = TEMPERATURES.map((value) => ({ value, label: TEMPERATURE_LABEL[value] }));
</script>

<FormDialog
	bind:open
	{onOpenChange}
	title="Change temperature"
	description={`Set one temperature on ${plural(ids.length, 'lead', 'leads')}. A lead that already has it is skipped.`}
	submitLabel="Change temperature"
	schema={bulkTemperatureSchema}
	initial={() => ({ temperature: 'warm' as const })}
	onSubmit={async (v) => {
		onDone(
			await mutation.mutateAsync({
				req: { lead_ids: [...ids], temperature: v.temperature },
				commandId
			})
		);
	}}
	formId="bulk-temperature-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<Select
			label="Temperature"
			name="temperature"
			bind:value={form.values.temperature}
			{options}
			required
			error={form.errors.temperature}
		/>
	{/snippet}
</FormDialog>
