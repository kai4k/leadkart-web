<script lang="ts">
	/** An admin records a member's date of joining and employment type; an empty field clears it. */
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { DatePicker, FormDialog, Select } from '#lib/components/form/index.ts';
	import { displayName } from '#lib/features/auth/index.ts';
	import { setMemberEmploymentMutation } from '../queries';
	import { setEmploymentRequestSchema } from '../schemas';
	import type { SetEmploymentRequest, UserDto } from '../types';
	import { EMPLOYMENT_TYPES } from '../view-models-team';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		member: UserDto;
	};
	let { open = $bindable(false), onOpenChange, member }: Props = $props();

	const mutation = setMemberEmploymentMutation();
	// The component outlives the surface: detach the observer when it opens or closes, so a late failure toasts.
	useResetOnChange(() => open, mutation);

	async function onSubmit(body: SetEmploymentRequest) {
		await mutation.mutateAsync({ id: member.membership_id, body });
	}
</script>

<FormDialog
	bind:open
	{onOpenChange}
	title={`${displayName(member)}'s employment`}
	submitLabel="Save employment"
	schema={setEmploymentRequestSchema}
	initial={() => ({
		joined_on: member.joined_on ?? '',
		employment_type: (member.employment_type ?? '') as SetEmploymentRequest['employment_type']
	})}
	{onSubmit}
	formId="member-employment-form"
>
	{#snippet fields(form)}
		<DatePicker
			label="Date of joining"
			name="joined_on"
			bind:valueString={form.values.joined_on}
			error={form.errors.joined_on}
		/>
		<Select
			label="Employment type"
			name="employment_type"
			placeholder="Not set"
			options={EMPLOYMENT_TYPES}
			bind:value={form.values.employment_type}
			error={form.errors.employment_type}
		/>
	{/snippet}
</FormDialog>
