<script lang="ts">
	/** Log a call on a lead: the outcome and what was said. A callback is a reminder, set separately. */
	import { FormDialog, Select, TextareaField } from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { logCallMutation } from '../queries';
	import { logCallSchema } from '../schemas';
	import { CALL_OUTCOME_LABEL } from '../view-models';

	type Props = { leadId: string; open: boolean; onOpenChange: (open: boolean) => void };
	let { leadId, open = $bindable(false), onOpenChange }: Props = $props();

	const mutation = logCallMutation();
	// The component outlives the surface: detach the observer when it opens or closes, so a late failure toasts.
	useResetOnChange(() => open, mutation);

	const outcomes = Object.entries(CALL_OUTCOME_LABEL).map(([value, label]) => ({ value, label }));
</script>

<FormDialog
	bind:open
	{onOpenChange}
	title="Log call"
	description="Record how the call went. It appears in the lead's activity."
	submitLabel="Log call"
	schema={logCallSchema}
	initial={() => ({ outcome: 'connected' as const, notes: '' })}
	onSubmit={(values) => mutation.mutateAsync({ id: leadId, req: values })}
	formId="log-call-form"
>
	{#snippet fields(form)}
		<Select
			label="Outcome"
			name="outcome"
			bind:value={form.values.outcome as string}
			options={outcomes}
			required
			error={form.errors.outcome}
		/>
		<TextareaField
			label="Notes"
			name="notes"
			maxlength={2000}
			bind:value={() => form.values.notes ?? '', (v) => (form.values.notes = v)}
			error={form.errors.notes}
		/>
	{/snippet}
</FormDialog>
