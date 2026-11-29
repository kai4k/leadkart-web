<!-- src/lib/features/users/components/DeactivateUserDialog.svelte -->
<script lang="ts">
	import { tick } from 'svelte';
	import { _ } from 'svelte-i18n';
	import { ReasonConfirmDialog } from '#lib/components/feedback/index.ts';
	import { Combobox, RadioGroup, RadioItem } from '#lib/components/form/index.ts';
	import { Alert } from '#lib/components/ui/alert/index.ts';
	import { deactivateUserMutation, handoverPreviewQuery } from '#lib/features/users/queries.ts';
	import type { UserDto } from '#lib/features/users/types.ts';
	import { displayName } from '#lib/features/auth/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { createMemberPicker } from '../member-picker.svelte';
	import { createDirectoryPicker } from '../directory-picker.svelte';
	import { handoverRequest, handoverTrayLines, type WorkTo } from '../view-models-handover';

	/**
	 * Deactivate a member and hand their work on (ADR 0077). The dialog shows what the act settles, asks where
	 * the work goes (the team lead, a named member, or the lightest-loaded teammate) and who their reports move
	 * under, then sends it all in the one call: nothing is left to remember afterwards.
	 */
	type Props = {
		open: boolean;
		user: UserDto | null;
		onOpenChange: (open: boolean) => void;
		/**
		 * Called once the member is deactivated (never before, and never blocking it): the page offers
		 * what comes next, e.g. moving the reports of a leaver whose move was skipped (ADR 0076 L8).
		 */
		onDeactivated?: (user: UserDto) => void;
	};

	let { open = $bindable(false), user, onOpenChange, onDeactivated }: Props = $props();

	const mutation = deactivateUserMutation();
	// The component outlives the surface: detach the observer(s) when it opens or closes, so a late failure toasts.
	useResetOnChange(() => open, mutation);

	const preview = handoverPreviewQuery(() => (open ? user?.membership_id : undefined));
	const lines = $derived(handoverTrayLines(preview.data));

	let workTo = $state<WorkTo>('manager');
	let workMember = $state('');
	let reportsTo = $state('');
	// the pickers offer active members only, never the leaver (Go refuses both with 422 anyway)
	const memberPicker = createMemberPicker('lead');
	const managerPicker = createDirectoryPicker(() => ({
		keep: (m) => m.status === 'active' && m.membership_id !== user?.membership_id
	}));
	// everything is reset every time the dialog opens
	useResetOnChange(() => open, {
		reset: () => {
			workTo = 'manager';
			workMember = '';
			reportsTo = '';
		}
	});

	// the member just deactivated, until the dialog has closed and the next surface may open
	let deactivated: UserDto | null = null;

	async function onConfirm(reason: string) {
		if (!user) return;
		const member = user;
		await mutation.mutateAsync({
			id: member.membership_id,
			reason,
			handover: handoverRequest({ workTo, workMember, reportsTo })
		});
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
	description="Deactivated members can't sign in until reactivated. All open sessions are revoked. Their work goes where you choose below."
	confirmLabel="Deactivate"
	reasonLabel="Reason (required, audited)"
	messages={{
		failed: $_('reasonConfirm.deactivateUser.failed'),
		forbidden: $_('reasonConfirm.deactivateUser.forbidden'),
		notFound: $_('reasonConfirm.deactivateUser.notFound'),
		conflict: $_('reasonConfirm.deactivateUser.conflict')
	}}
	{onConfirm}
>
	{#snippet extra()}
		{#if lines.length > 0}
			<Alert variant="tray" tone="info" data-testid="handover-counts">
				<ul class="m-0 flex list-none flex-col gap-1 p-0">
					{#each lines as line (line)}
						<li>{line}</li>
					{/each}
				</ul>
			</Alert>
		{/if}
		<RadioGroup label="Hand their work to" bind:value={workTo as string} name="work_to">
			<RadioItem
				value="manager"
				label={preview.data?.effective_manager
					? 'Their team lead'
					: 'Their team lead (the company owner)'}
			/>
			<RadioItem value="member" label="Someone else" />
			<RadioItem
				value="auto"
				label="Auto-assign"
				hint={preview.data
					? `The lightest-loaded of ${preview.data.auto_candidates} teammates`
					: undefined}
				disabled={preview.data?.auto_candidates === 0}
			/>
		</RadioGroup>
		{#if workTo === 'member'}
			<Combobox
				label="New owner of their leads and tasks"
				name="work_member"
				placeholder="Search a team member"
				options={memberPicker.options}
				value={workMember}
				onValueChange={(v) => (workMember = v)}
				onInput={memberPicker.setQuery}
				loading={memberPicker.loading}
				emptyState={memberPicker.emptyState}
				clearable
			/>
		{/if}
		{#if (preview.data?.direct_reports ?? 0) > 0}
			<Combobox
				label="Their reports move under"
				name="reports_to"
				placeholder="Their team lead (default)"
				options={managerPicker.options}
				value={reportsTo}
				onValueChange={(v) => (reportsTo = v)}
				onInput={managerPicker.setQuery}
				loading={managerPicker.loading}
				emptyState={managerPicker.emptyState}
				clearable
			/>
		{/if}
	{/snippet}
</ReasonConfirmDialog>
