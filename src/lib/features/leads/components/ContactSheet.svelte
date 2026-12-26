<script lang="ts">
	/** Another person of the lead's business: added, or edited. */
	import { onField } from '#lib/api/on-field.ts';
	import { FormSheet, TextField } from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { saveLeadContactMutation } from '../queries';
	import { leadContactSchema, type LeadContact } from '../schemas';

	type Props = {
		leadId: string;
		open: boolean;
		onOpenChange: (open: boolean) => void;
		/** the contact being edited; null adds one */
		contact: LeadContact | null;
	};
	let { leadId, open, onOpenChange, contact }: Props = $props();

	const save = saveLeadContactMutation();
	useResetOnChange(() => open, save);
</script>

<FormSheet
	{open}
	{onOpenChange}
	title={contact ? 'Edit contact' : 'Add contact'}
	submitLabel={contact ? 'Save' : 'Add contact'}
	schema={leadContactSchema}
	initial={() => ({
		name: contact?.name ?? '',
		role: contact?.role ?? '',
		phone_e164: contact?.phone_e164 ?? '',
		email: contact?.email ?? ''
	})}
	onSubmit={async (v) => {
		try {
			await save.mutateAsync({ leadId, contactId: contact?.id, body: v });
		} catch (e) {
			throw onField(e, { phone_invalid: 'phone_e164', email_invalid: 'email' });
		}
	}}
	formId="lead-contact-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<TextField
			label="Name"
			name="name"
			maxlength={100}
			required
			bind:value={form.values.name}
			error={form.errors.name}
		/>
		<TextField
			label="Role"
			name="role"
			maxlength={60}
			bind:value={form.values.role}
			error={form.errors.role}
		/>
		<TextField
			label="Mobile"
			name="phone_e164"
			format="phone"
			bind:value={form.values.phone_e164 as string}
			error={form.errors.phone_e164}
		/>
		<TextField
			label="Email"
			name="email"
			format="email"
			autocomplete="off"
			bind:value={form.values.email}
			error={form.errors.email}
		/>
	{/snippet}
</FormSheet>
