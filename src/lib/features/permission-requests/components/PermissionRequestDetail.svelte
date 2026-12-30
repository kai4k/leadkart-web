<script lang="ts">
	/**
	 * One permission request, in the detail pane: what was asked for, why, and how it was decided. The decisions
	 * OFFERED come from Go's answers only (`decisionControls`): Go shows the detail to the requester or to someone who
	 * may deny it, and `can_approve` rides on the approver queue's copy. The browser holds no permission or rank rule.
	 * Approve takes an optional note, Deny a required reason; Go's refusal of either is said on the field it names.
	 */
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import { offers } from '#lib/api/impersonation-offered-actions.ts';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import { FormDialog, TextareaField } from '#lib/components/form/index.ts';
	import { Badge, Button, ConfirmDialog, DescriptionList } from '#lib/components/ui/index.ts';
	import { createDialogState } from '#lib/hooks/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { attributionName, memberNamesQuery } from '#lib/features/users/index.ts';
	import { formatDateTime } from '#lib/utils/format.ts';
	import {
		approvePermissionRequestMutation,
		cancelPermissionRequestMutation,
		denyPermissionRequestMutation,
		permissionRequestDetailQuery,
		permissionRequestQueueItemQuery
	} from '../queries';
	import {
		approvePermissionRequestSchema,
		denyPermissionRequestSchema,
		type PermissionRequestDto
	} from '../schemas';
	import {
		canCancel,
		canDecide,
		daysOrIndefinite,
		decisionControls,
		permissionRequestStateOf
	} from '../view-models';
	import { permissionDescription } from '#lib/features/roles/index.ts';

	let { id }: { id: string } = $props();

	const callerMembershipId = $derived(session.principal?.membershipId ?? '');
	// an impersonation session decides nothing and withdraws nothing (Go refuses all three)
	const may = $derived({
		approve: offers(session.capabilities, 'POST /v1/permission-requests/{requestId}/approve'),
		deny: offers(session.capabilities, 'POST /v1/permission-requests/{requestId}/deny'),
		cancel: offers(session.capabilities, 'POST /v1/permission-requests/{requestId}/cancel')
	});

	const query = permissionRequestDetailQuery(() => id);
	// Approving is what needs the queue: `can_approve` (whether approving it as asked would pass) is sent only there.
	const queueItem = permissionRequestQueueItemQuery(
		() => id,
		() => query.data !== undefined && canDecide(query.data, callerMembershipId)
	);

	const approve = approvePermissionRequestMutation();
	const deny = denyPermissionRequestMutation();
	const cancel = cancelPermissionRequestMutation();
	const approveDialog = createDialogState();
	const denyDialog = createDialogState();
	const cancelDialog = createDialogState();
	// the component outlives each surface: detach an observer when its dialog opens or closes
	useResetOnChange(() => approveDialog.open, approve);
	useResetOnChange(() => denyDialog.open, deny);

	// a failure is reported by the global mutation handler (a toast); the dialog just stays open
	async function confirmCancel() {
		try {
			await cancel.mutateAsync(id);
			cancelDialog.onOpenChange(false);
		} catch {
			/* reported */
		}
	}

	// who asked: a request someone else submitted is the approver's to weigh, so it names them (the caller's own does not)
	const names = memberNamesQuery(
		() =>
			query.data && query.data.requester_membership_id !== callerMembershipId
				? [query.data.requester_membership_id]
				: [],
		() => query.data !== undefined
	);

	function facts(req: PermissionRequestDto) {
		const theirs = req.requester_membership_id !== callerMembershipId;
		return [
			...(theirs
				? [
						{
							label: 'Requested by',
							value: attributionName(names.data ?? new Map(), req.requester_membership_id)
						}
					]
				: []),
			{ label: 'Permission', value: req.permission, mono: true },
			{ label: 'Duration', value: daysOrIndefinite(req.duration_days) },
			{ label: 'Reason', value: req.reason, span: 2 as const, multiline: true },
			{ label: 'Submitted', value: formatDateTime(req.created_at) },
			{ label: 'Decided', value: req.decided_at ? formatDateTime(req.decided_at) : null },
			{
				label: 'Decision reason',
				value: req.decision_reason,
				span: 2 as const,
				multiline: true
			},
			{ label: 'Grant expires', value: req.expires_at ? formatDateTime(req.expires_at) : null }
		].filter((f) => f.value);
	}

	const errorLines = {
		403: "You don't have permission to decide this request.",
		404: "This request doesn't exist or you don't have access.",
		409: 'This request has already been decided or withdrawn.'
	};
</script>

<QueryState
	{query}
	noun="permission request"
	notFound="This request doesn't exist or you don't have access."
>
	{#snippet children(req)}
		{@const state = permissionRequestStateOf(req)}
		{@const decision = decisionControls(req, callerMembershipId, queueItem.data)}
		{@const mayCancel = may.cancel && canCancel(req, callerMembershipId)}
		{@const mayDeny = may.deny && decision.canDeny}
		<DetailPane
			testId="permission-request-detail"
			footer={mayDeny || mayCancel ? requestActions : undefined}
		>
			{#snippet title()}{permissionDescription(req.permission)}{/snippet}
			{#snippet meta()}<p>Asked for {daysOrIndefinite(req.duration_days)}</p>{/snippet}
			{#snippet badge()}<Badge variant={state.variant}>{state.label}</Badge>{/snippet}
			<DescriptionList items={facts(req)} />
		</DetailPane>

		{#snippet requestActions()}
			{#if mayCancel}
				<Button variant="ghost" onclick={() => cancelDialog.show()}>Cancel request</Button>
			{:else}
				<Button variant="destructive" onclick={() => denyDialog.show()}>Deny</Button>
				{#if may.approve && decision.canApprove}
					<Button onclick={() => approveDialog.show()}>Approve</Button>
				{/if}
			{/if}
		{/snippet}

		<FormDialog
			bind:open={approveDialog.open}
			onOpenChange={approveDialog.onOpenChange}
			title="Approve this request"
			description="It grants {permissionDescription(
				req.permission
			)} ({req.permission}) for {daysOrIndefinite(req.duration_days)}."
			submitLabel="Approve"
			schema={approvePermissionRequestSchema}
			initial={() => ({ decision_reason: '' })}
			onSubmit={async (values) => {
				await approve.mutateAsync({
					id,
					decision_reason: values.decision_reason?.trim() || undefined
				});
			}}
			formId="permission-request-approve-form"
			{errorLines}
		>
			{#snippet fields(form)}
				<TextareaField
					label="Approval note (optional)"
					name="decision_reason"
					singleLine
					rows={2}
					maxlength={1024}
					bind:value={
						() => form.values.decision_reason ?? '', (v) => (form.values.decision_reason = v)
					}
					error={form.errors.decision_reason}
				/>
			{/snippet}
		</FormDialog>

		<FormDialog
			bind:open={denyDialog.open}
			onOpenChange={denyDialog.onOpenChange}
			title="Deny this request"
			description="The requester is told why."
			submitLabel="Deny"
			submitVariant="destructive"
			schema={denyPermissionRequestSchema}
			initial={() => ({ decision_reason: '' })}
			onSubmit={async (values) => {
				await deny.mutateAsync({ id, decision_reason: values.decision_reason.trim() });
			}}
			formId="permission-request-deny-form"
			{errorLines}
		>
			{#snippet fields(form)}
				<TextareaField
					label="Reason (required)"
					name="decision_reason"
					singleLine
					rows={2}
					maxlength={1024}
					bind:value={form.values.decision_reason}
					error={form.errors.decision_reason}
					required
				/>
			{/snippet}
		</FormDialog>

		<ConfirmDialog
			bind:open={cancelDialog.open}
			onOpenChange={cancelDialog.onOpenChange}
			title="Cancel this request?"
			description="It is withdrawn and cannot be decided any more. You can ask again."
			confirmLabel="Cancel request"
			variant="warning"
			loading={cancel.isPending}
			onConfirm={confirmCancel}
		/>
	{/snippet}
</QueryState>
