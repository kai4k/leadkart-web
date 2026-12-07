<!-- src/lib/features/users/components/SwitchOffDialog.svelte -->
<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { ReasonConfirmDialog } from '#lib/components/feedback/index.ts';
	import { displayName } from '#lib/features/auth/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { switchOffMemberMutation } from '../queries';
	import type { UserDto } from '../types';

	/**
	 * Switch an active member off (ADR 0079): they cannot sign in until someone activates them, and everything they hold
	 * stays with them (a member who has gone is "marked as left" instead, which hands the work on). Asks only why, through
	 * the shared reason dialog. Fetched when first opened (`MemberDetail` loads it lazily), so Team's route chunk stays small.
	 */
	type Props = {
		open: boolean;
		user: UserDto | null;
		onOpenChange: (open: boolean) => void;
	};
	let { open = $bindable(false), user, onOpenChange }: Props = $props();

	const mutation = switchOffMemberMutation();
	// The component outlives the dialog: detach the observer when it opens or closes, so a late failure toasts.
	useResetOnChange(() => open, mutation);

	async function onConfirm(reason: string) {
		if (!user) return;
		await mutation.mutateAsync({ id: user.membership_id, reason });
	}
</script>

<ReasonConfirmDialog
	bind:open
	{onOpenChange}
	title="Switch off {user ? displayName(user) : 'member'}?"
	description="They can't sign in until you activate them. Their leads, tasks and reports stay with them."
	confirmLabel="Switch off"
	variant="danger"
	reasonLabel="Reason (required, audited)"
	messages={{
		failed: $_('reasonConfirm.switchOff.failed'),
		forbidden: $_('reasonConfirm.switchOff.forbidden'),
		notFound: $_('reasonConfirm.switchOff.notFound'),
		conflict: $_('reasonConfirm.switchOff.conflict')
	}}
	{onConfirm}
/>
