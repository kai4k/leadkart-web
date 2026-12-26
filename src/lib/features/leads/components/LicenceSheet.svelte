<script lang="ts">
	/** One drug licence of a lead. Go takes the whole set, so this sends the others back unchanged. */
	import CheckboxGroup from '#lib/components/form/CheckboxGroup.svelte';
	import { DatePicker, FormSheet, TextField } from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { DRUG_LICENCE_FORMS } from '#lib/features/tenant/index.ts';
	import { replaceLeadLicencesMutation } from '../queries';
	import { leadLicenceSchema, type LeadLicence } from '../schemas';
	import { licenceSet } from '../view-models';

	type Props = {
		leadId: string;
		open: boolean;
		onOpenChange: (open: boolean) => void;
		/** the licences in use now */
		licences: LeadLicence[];
		/** the one being replaced; null adds one */
		licence: LeadLicence | null;
	};
	let { leadId, open, onOpenChange, licences, licence }: Props = $props();

	const save = replaceLeadLicencesMutation();
	useResetOnChange(() => open, save);
	const options = DRUG_LICENCE_FORMS.map((f) => ({ id: f, label: `Form ${f}` }));
</script>

<FormSheet
	{open}
	{onOpenChange}
	title={licence ? 'Replace licence' : 'Add licence'}
	submitLabel={licence ? 'Save' : 'Add licence'}
	schema={leadLicenceSchema}
	initial={() => ({
		number: licence?.number ?? '',
		forms: [...(licence?.forms ?? [])],
		valid_from: licence?.valid_from ?? '',
		valid_to: licence?.valid_to ?? ''
	})}
	onSubmit={async (v) => {
		await save.mutateAsync({ leadId, items: licenceSet(licences, licence, v) });
	}}
	formId="lead-licence-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<CheckboxGroup
			label="Forms"
			{options}
			bind:value={() => form.values.forms ?? [], (v) => (form.values.forms = v)}
			error={form.errors.forms}
		/>
		<TextField
			label="Licence number"
			name="number"
			maxlength={30}
			required
			bind:value={form.values.number}
			error={form.errors.number}
		/>
		<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
			<DatePicker
				label="Valid from"
				name="valid_from"
				valueString={form.values.valid_from}
				onValueStringChange={(v) => (form.values.valid_from = v)}
				error={form.errors.valid_from}
			/>
			<DatePicker
				label="Valid to"
				name="valid_to"
				valueString={form.values.valid_to}
				onValueStringChange={(v) => (form.values.valid_to = v)}
				error={form.errors.valid_to}
			/>
		</div>
	{/snippet}
</FormSheet>
