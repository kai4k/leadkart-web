<!-- src/lib/features/users/components/SwitchOffDialog.svelte -->
<script lang="ts">
	import { z } from 'zod';
	import { FormDialog, TextareaField } from '#lib/components/form/index.ts';
	import { reasonField } from '#lib/api/request-schema.ts';
	import { displayName } from '#lib/features/auth/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { switchOffMemberMutation } from '../queries';
	import type { UserDto } from '../types';

	/**
	 * Switch an active member off (ADR 0079): they cannot sign in until someone activates them, and everything they hold
	 * stays with them (a member who has gone is "marked as left" instead, which hands the work on). Asks only why.
	 * Fetched when first opened (`MemberDetail` loads it lazily), so Team's route chunk stays small.
	 */
	type Props = {
		open: boolean;
		user: UserDto | null;
		onOpenChange: (open: boolean) => void;
	};
	let { open = $bindable(false), user, onOpenChange }: Props = $props();

	const schema = z.object({ reason: reasonField });
	const mutation = switchOffMemberMutation();
	// The component outlives the surface: detach the observer when it opens or closes, so a late failure toasts.
	useResetOnChange(() => open, mutation);

	async function onSubmit(values: z.output<typeof schema>) {
		if (!user) return;
		await mutation.mutateAsync({ id: user.membership_id, reason: values.reason });
	}
</script>

<FormDialog
	bind:open
	{onOpenChange}
	title="Switch off {user ? displayName(user) : 'member'}?"
	description="They can't sign in until you activate them. Their leads, tasks and reports stay with them."
	submitLabel="Switch off"
	submitVariant="destructive"
	{schema}
	initial={() => ({ reason: '' })}
	{onSubmit}
	formId="switch-off-form"
	errorLines={{
		403: "You don't have permission to switch this member off.",
		404: 'This member could not be found.',
		409: 'This member cannot be switched off right now (for example the last active owner).'
	}}
>
	{#snippet fields(form)}
		<TextareaField
			label="Reason (required, audited)"
			name="reason"
			bind:value={form.values.reason}
			error={form.errors.reason}
			required
		/>
	{/snippet}
</FormDialog>
