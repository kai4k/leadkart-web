<script lang="ts">
	/**
	 * An admin changes someone's sign-in email directly (ADR 0078): no email is sent, the change is at once, the person
	 * is signed out everywhere and told in their inbox. Used for a company's member (`/v1/users/{id}/email`) and for
	 * LeadKart staff's person (`/v1/platform/persons/{id}/email`): the caller hands in the mutation that knows which.
	 * Go says why a change is refused (`email_taken`, `email_same`, `insufficient_rank`, `not_allowed_cross_company`,
	 * `self_modification_forbidden`, `impersonation_not_allowed`, a 429 with its wait); the form shows that line.
	 */
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { FormDialog, TextField } from '#lib/components/form/index.ts';
	import { changeEmailSchema, type ChangeEmail } from '../schemas';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		/** Whose email it changes (a membership or person id, whichever the mutation's routes take). */
		id: string;
		/** Who it is for, named in the title. */
		name: string;
		/** The address now, shown so the admin sees what changes. */
		currentEmail?: string | null;
		/** The caller's `changeEmailMutation` (it knows the routes): `mutateAsync` sends, `reset` detaches the observer. */
		mutation: {
			mutateAsync: (vars: { id: string; email: string }) => Promise<unknown>;
			reset: () => void;
		};
	};
	let { open = $bindable(false), onOpenChange, id, name, currentEmail, mutation }: Props = $props();

	// The component outlives the surface: detach the observer when it opens or closes, so a late failure toasts.
	useResetOnChange(() => open, { reset: () => mutation.reset() });

	async function onSubmit(values: ChangeEmail) {
		await mutation.mutateAsync({ id, email: values.email });
	}
</script>

<FormDialog
	bind:open
	{onOpenChange}
	title={`Change ${name}'s email`}
	description={currentEmail
		? `Now ${currentEmail}. The new address signs in at once and ${name} is signed out everywhere.`
		: `The new address signs in at once and ${name} is signed out everywhere.`}
	submitLabel="Change email"
	schema={changeEmailSchema}
	initial={() => ({ email: '' })}
	{onSubmit}
	formId="change-email-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<TextField
			label="New email"
			name="email"
			format="email"
			required
			bind:value={form.values.email}
			error={form.errors.email}
		/>
	{/snippet}
</FormDialog>
