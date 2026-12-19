<script lang="ts">
	/** One drug licence: added, or edited as it was when the sheet opened. */
	import { invalidateAll } from '$app/navigation';
	import CheckboxGroup from '#lib/components/form/CheckboxGroup.svelte';
	import { DatePicker, FormSheet, TextField } from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { saveDrugLicenceMutation } from '../mutations';
	import { DRUG_LICENCE_FORMS, drugLicenceFormSchema, type DrugLicence } from '../schemas';
	import { drugLicenceBody, drugLicenceFormValues } from '../view-models-drug-licences';

	type Props = {
		tenantId: string;
		open: boolean;
		onOpenChange: (open: boolean) => void;
		/** The licence being edited; null adds one. */
		licence: DrugLicence | null;
	};
	let { tenantId, open, onOpenChange, licence }: Props = $props();

	const save = saveDrugLicenceMutation(() => tenantId);
	useResetOnChange(() => open, save);
	const options = DRUG_LICENCE_FORMS.map((f) => ({ id: f, label: `Form ${f}` }));
</script>

<FormSheet
	{open}
	{onOpenChange}
	title={licence ? 'Edit drug licence' : 'Add a drug licence'}
	submitLabel={licence ? 'Save' : 'Add licence'}
	schema={drugLicenceFormSchema}
	initial={() => drugLicenceFormValues(licence)}
	onSubmit={async (v) => {
		await save.mutateAsync({ body: drugLicenceBody(v), target: licence ?? undefined });
		// the layout's "missing from the company profile" list is a server load
		void invalidateAll();
	}}
	formId="drug-licence-form"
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
			bind:value={() => form.values.number ?? '', (v) => (form.values.number = v)}
			error={form.errors.number}
		/>
		<TextField
			label="Issuing state code"
			name="issuing_state_code"
			maxlength={10}
			required
			bind:value={
				() => form.values.issuing_state_code ?? '', (v) => (form.values.issuing_state_code = v)
			}
			error={form.errors.issuing_state_code}
		/>
		<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
			<DatePicker
				label="Valid from"
				name="valid_from"
				valueString={form.values.valid_from}
				onValueStringChange={(v) => (form.values.valid_from = v)}
				required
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
