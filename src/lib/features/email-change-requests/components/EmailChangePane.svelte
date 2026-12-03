<script lang="ts">
	/**
	 * One email-change request, in a detail pane: the address asked for, why, who decides it and how it was decided.
	 * What is OFFERED comes from the request alone: its requester may withdraw it while it waits; anyone else who can
	 * read a pending request is a decider (Go shows it to the requester or to someone who may decide it, and answers
	 * `self_modification_forbidden`, `insufficient_rank` and `not_allowed_cross_company` itself). Approve is the one
	 * primary action; Deny takes the reason the requester reads. `staff` decides through LeadKart staff's
	 * routes and hands the answer to `onDecided` (the queue lists pending requests only, so the decided one leaves it).
	 */
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import { ReasonConfirmDialog } from '#lib/components/feedback/index.ts';
	import { Alert, Badge, Button, DescriptionList } from '#lib/components/ui/index.ts';
	import { describeError } from '#lib/api/errors.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { attributionName, memberNamesQuery } from '#lib/features/users/index.ts';
	import { formatDateTime } from '#lib/utils/format.ts';
	import {
		approveEmailChangeMutation,
		denyEmailChangeMutation,
		withdrawEmailChangeMutation
	} from '../queries';
	import type { EmailChangeRequest } from '../schemas';
	import type { StaffDecisions } from '../types';
	import { APPROVER_LABEL, emailChangeDecisionLine, emailChangeStateOf } from '../view-models';

	type Props = {
		request: EmailChangeRequest;
		/** LeadKart staff's queue: its decisions (no names to read there); without it, the member's own or their company's. */
		staffDecisions?: StaffDecisions;
	};
	let { request, staffDecisions }: Props = $props();

	const staff = $derived(staffDecisions !== undefined);
	const approveCompany = approveEmailChangeMutation();
	const denyCompany = denyEmailChangeMutation();
	const withdraw = withdrawEmailChangeMutation();
	const approve = $derived(staffDecisions?.approve ?? approveCompany);
	const deny = $derived(staffDecisions?.deny ?? denyCompany);
	let denying = $state(false);

	const mine = $derived(request.requester_membership_id === session.principal?.membershipId);
	const pending = $derived(request.state === 'pending');
	const mayWithdraw = $derived(pending && mine && !staff);
	const mayDecide = $derived(pending && !mine);

	// who asked: a request someone else submitted names them (the caller's own, and staff's, do not)
	const names = memberNamesQuery(
		() => (!staff && !mine ? [request.requester_membership_id] : []),
		() => !staff && !mine
	);

	const facts = $derived(
		[
			...(!staff && !mine
				? [
						{
							label: 'Requested by',
							value: attributionName(names.data ?? new Map(), request.requester_membership_id)
						}
					]
				: []),
			{ label: 'Current email', value: request.current_email },
			{ label: 'New email', value: request.new_email },
			{ label: 'Reason', value: request.reason, span: 2 as const, multiline: true },
			...(mine ? [{ label: 'Decided by', value: APPROVER_LABEL[request.approver] }] : []),
			{ label: 'Submitted', value: formatDateTime(request.created_at) },
			{ label: 'Decided', value: request.decided_at ? formatDateTime(request.decided_at) : null }
		].filter((f) => f.value)
	);

	const refused = {
		failed: 'The request could not be denied. Try again.',
		forbidden: 'You cannot decide this request.',
		notFound: 'This request is no longer available to you.',
		conflict: 'This request has just been decided. Reload it.'
	};

	// Approve and Withdraw fail inline (their mutations skip the toast): Go's code says why (the address was taken
	// meanwhile, someone else decided first, not yours to decide), else the line for the status.
	const decisionFailure = $derived.by(() => {
		const err = approve.error ?? withdraw.error;
		if (!err) return null;
		return describeError(err, {
			fallback: 'The decision could not be saved. Try again.',
			status: { 403: refused.forbidden, 404: refused.notFound, 409: refused.conflict }
		});
	});

	const status = $derived(emailChangeStateOf(request));
	const decided = $derived(emailChangeDecisionLine(request));

	async function onApprove() {
		try {
			const answer = await approve.mutateAsync({ id: request.id });
			staffDecisions?.onDecided(answer);
		} catch {
			/* said inline */
		}
	}
	async function onDeny(reason: string) {
		const vars = { id: request.id, reason };
		const answer = await deny.mutateAsync(vars);
		staffDecisions?.onDecided(answer);
	}
</script>

<DetailPane testId="email-change-detail" footer={mayWithdraw || mayDecide ? actions : undefined}>
	{#snippet title()}<span data-testid="email-change-title">Email change · {request.new_email}</span
		>{/snippet}
	{#snippet meta()}<p>{formatDateTime(request.created_at)}</p>{/snippet}
	{#snippet badge()}<Badge variant={status.variant}>{status.label}</Badge>{/snippet}

	{#if decisionFailure}
		<Alert variant="tray" tone="danger" data-testid="email-change-decision-error"
			>{decisionFailure}</Alert
		>
	{/if}
	<DescriptionList items={facts} />
	{#if decided}
		<Alert variant="tray" tone={request.state === 'denied' ? 'danger' : 'neutral'}>{decided}</Alert>
	{/if}
	{#if mayDecide}
		<Alert variant="tray" tone="neutral">
			Approving changes the sign-in email at once and signs the person out everywhere.
		</Alert>
	{/if}
</DetailPane>

{#snippet actions()}
	{#if mayWithdraw}
		<Button
			variant="ghost"
			loading={withdraw.isPending}
			onclick={() => withdraw.mutate({ id: request.id })}>Withdraw</Button
		>
	{:else}
		<span class="flex gap-2">
			<Button variant="secondary" onclick={() => (denying = true)}>Deny</Button>
			<Button loading={approve.isPending} onclick={onApprove}>Approve</Button>
		</span>
	{/if}
{/snippet}

<ReasonConfirmDialog
	bind:open={denying}
	onOpenChange={(o) => (denying = o)}
	title="Deny this request"
	description="The requester sees your reason."
	confirmLabel="Deny"
	variant="danger"
	reasonLabel="Why is it denied?"
	messages={refused}
	onConfirm={onDeny}
/>
