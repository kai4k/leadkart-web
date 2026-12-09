<script lang="ts">
	/**
	 * Ask for a different sign-in email: a form sheet (the milk `ui/sheet`) with the new address and why. Nothing changes
	 * until it is approved (the member's company admin, or LeadKart staff for an owner); Go answers who decides it.
	 */
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { FormSheet, TextareaField, TextField } from '#lib/components/form/index.ts';
	import { requestEmailChangeMutation } from '../queries';
	import { requestEmailChangeSchema } from '../schemas';

	type Props = { open: boolean; onOpenChange: (open: boolean) => void };
	let { open = $bindable(false), onOpenChange }: Props = $props();

	const mutation = requestEmailChangeMutation();
	// The component outlives the surface: detach the observer when it opens or closes, so a late failure toasts.
	useResetOnChange(() => open, mutation);
</script>

<FormSheet
	bind:open
	{onOpenChange}
	title="Request an email change"
	description="Your company admin decides it (LeadKart support for a company owner). When it is approved your sign-in email for this company changes at once and you sign in to this company again. Your other companies keep the old address."
	submitLabel="Send request"
	schema={requestEmailChangeSchema}
	initial={() => ({ new_email: '', reason: '' })}
	onSubmit={async (values) => {
		await mutation.mutateAsync(values);
	}}
	formId="request-email-change-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<TextField
			label="New email"
			name="new_email"
			format="email"
			required
			bind:value={form.values.new_email}
			error={form.errors.new_email}
		/>
		<TextareaField
			label="Why do you need it changed?"
			name="reason"
			singleLine
			rows={3}
			maxlength={500}
			required
			bind:value={form.values.reason}
			error={form.errors.reason}
		/>
	{/snippet}
</FormSheet>
