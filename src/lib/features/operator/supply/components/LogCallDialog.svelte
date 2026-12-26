<script lang="ts">
	/** Logs one call. A busy contact gets a callback time; the consent question is asked in the fixed words. */
	import { FormDialog, DatePicker, Select, TextareaField } from '#lib/components/form/index.ts';
	import TimeField from '#lib/components/form/TimeField.svelte';
	import { createCommandSubmit } from '#lib/api/command-submit.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { logCallMutation } from '../mutations';
	import { logCallSchema, type Tier } from '../schemas';
	import { consentQuestion, logCallBody, OUTCOME_LABEL, verifyDefaults } from '../view-models';

	let {
		open = $bindable(false),
		id,
		tiers
	}: { open?: boolean; id: string; tiers: readonly Tier[] } = $props();

	const save = logCallMutation(() => id);
	const submit = createCommandSubmit(save, () => open);
	useResetOnChange(() => open, save);
	// no tier is picked during a call: the question is asked with the standard tier's limit
	const asked = $derived(verifyDefaults(tiers, 'standard'));
</script>

<FormDialog
	formId="contact-call-form"
	onOpenChange={(next) => (open = next)}
	bind:open
	title="Log call"
	submitLabel="Log call"
	schema={logCallSchema}
	initial={() => ({
		outcome: 'no_answer' as const,
		notes: '',
		consent: '' as const,
		callback_date: '',
		callback_from: '',
		callback_to: ''
	})}
	onSubmit={async (values) => {
		await submit(logCallBody(values));
	}}
>
	{#snippet fields(form)}
		<Select
			label="Outcome"
			name="outcome"
			bind:value={form.values.outcome}
			options={Object.entries(OUTCOME_LABEL).map(([value, label]) => ({ value, label }))}
			error={form.errors.outcome}
			required
		/>
		{#if form.values.outcome === 'busy'}
			<DatePicker
				label="Call back on"
				name="callback_date"
				bind:valueString={form.values.callback_date}
				error={form.errors.callback_date}
				required
			/>
			<div class="grid grid-cols-2 gap-3">
				<TimeField
					label="From"
					name="callback_from"
					bind:value={form.values.callback_from}
					error={form.errors.callback_from}
				/>
				<TimeField
					label="To"
					name="callback_to"
					bind:value={form.values.callback_to}
					error={form.errors.callback_to}
				/>
			</div>
		{/if}
		<TextareaField
			label="Notes"
			name="notes"
			bind:value={form.values.notes}
			error={form.errors.notes}
			maxlength={2000}
		/>
		{#if asked}
			<Select
				label={consentQuestion(asked.saleLimit)}
				name="consent"
				bind:value={form.values.consent}
				options={[
					{ value: '', label: 'Not asked' },
					{ value: 'yes', label: 'Said yes' },
					{ value: 'no', label: 'Said no' }
				]}
				error={form.errors.consent}
			/>
		{/if}
	{/snippet}
</FormDialog>
