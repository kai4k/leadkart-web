<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { ReasonConfirmDialog } from '#lib/components/feedback/index.ts';
	import { deactivateRoleMutation } from '#lib/features/roles/queries.ts';
	import type { RoleDto } from '#lib/features/roles/types.ts';
	import { ConflictError } from '#lib/api/api-errors.ts';
	import { roleHoldersMessage, type RoleHoldersMessage } from '#lib/features/roles/view-models.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';

	type Props = { open: boolean; role: RoleDto | null; onOpenChange: (open: boolean) => void };
	let { open = $bindable(false), role, onOpenChange }: Props = $props();

	const mutation = deactivateRoleMutation();
	// The component outlives the surface: detach the observer(s) when it opens or closes, so a late failure toasts.
	useResetOnChange(() => open, mutation);

	// Who still holds the role, from the 409 `role_in_use` body (typed on ConflictError). Keyed by role and cleared on
	// every close, so a later open never shows the line of an earlier attempt.
	let refusal = $state<{ id: string; line: RoleHoldersMessage | null } | null>(null);
	const held = $derived(refusal !== null && refusal.id === role?.id ? refusal.line : null);

	function handleOpenChange(next: boolean) {
		refusal = null;
		onOpenChange(next);
	}

	async function onConfirm() {
		if (!role) return;
		// An earlier refusal's line must not stay on screen next to a different one.
		refusal = null;
		try {
			await mutation.mutateAsync(role.id);
		} catch (err) {
			if (err instanceof ConflictError)
				refusal = { id: role.id, line: roleHoldersMessage(err.holders, err.holderNames) };
			throw err;
		}
	}
</script>

<ReasonConfirmDialog
	bind:open
	onOpenChange={handleOpenChange}
	title={`Deactivate role "${role?.name ?? ''}"?`}
	description="It can't be given to anyone and confers nothing until it is reactivated. A role that people still hold can't be deactivated."
	confirmLabel="Deactivate role"
	askReason={false}
	confirmText={role?.name ?? ''}
	messages={{
		failed: $_('reasonConfirm.deactivateRole.failed'),
		forbidden: $_('reasonConfirm.deactivateRole.forbidden'),
		notFound: $_('reasonConfirm.deactivateRole.notFound'),
		conflict: $_('reasonConfirm.deactivateRole.conflict')
	}}
	{onConfirm}
>
	{#snippet bannerDetail()}
		{#if held}<p class="mt-2">{$_(held.key, { values: held.values })}</p>{/if}
	{/snippet}
</ReasonConfirmDialog>
