<!-- src/lib/features/users/components/DeactivateUserDialog.svelte -->
<script lang="ts">
	import { tick } from 'svelte';
	import { _ } from 'svelte-i18n';
	import { ReasonConfirmDialog } from '#lib/components/feedback/index.ts';
	import { deactivateUserMutation } from '#lib/features/users/queries.ts';
	import type { UserDto } from '#lib/features/users/types.ts';
	import { displayName } from '#lib/features/auth/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';

	type Props = {
		open: boolean;
		user: UserDto | null;
		onOpenChange: (open: boolean) => void;
		/**
		 * Called once the member is deactivated (never before, and never blocking it): the page offers
		 * what comes next, e.g. moving the reports of a leaver who managed people (ADR 0076 L8).
		 */
		onDeactivated?: (user: UserDto) => void;
	};

	let { open = $bindable(false), user, onOpenChange, onDeactivated }: Props = $props();

	const mutation = deactivateUserMutation();
	// The component outlives the surface: detach the observer(s) when it opens or closes, so a late failure toasts.
	useResetOnChange(() => open, mutation);

	// the member just deactivated, until the dialog has closed and the next surface may open
	let deactivated: UserDto | null = null;

	async function onConfirm(reason: string) {
		if (!user) return;
		const member = user;
		await mutation.mutateAsync({ id: member.membership_id, reason });
		deactivated = member;
	}

	// The next surface opens only once this dialog's close has been applied to the DOM (`tick`), so it opens into a
	// settled page and focus does not fight the one being restored: no timer, no guess about when that is.
	async function handleOpenChange(next: boolean) {
		onOpenChange(next);
		if (next || !deactivated) return;
		const member = deactivated;
		deactivated = null;
		await tick();
		onDeactivated?.(member);
	}
</script>

<ReasonConfirmDialog
	bind:open
	onOpenChange={handleOpenChange}
	title="Deactivate {user ? displayName(user) : 'user'}"
	description="Deactivated members can't sign in until reactivated. All open sessions are revoked. Deactivated members are not shown in the team list."
	confirmLabel="Deactivate"
	reasonLabel="Reason (required, audited)"
	messages={{
		failed: $_('reasonConfirm.deactivateUser.failed'),
		forbidden: $_('reasonConfirm.deactivateUser.forbidden'),
		notFound: $_('reasonConfirm.deactivateUser.notFound'),
		conflict: $_('reasonConfirm.deactivateUser.conflict')
	}}
	{onConfirm}
/>
