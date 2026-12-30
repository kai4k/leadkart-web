<script lang="ts">
	/**
	 * One email-change request, in a detail pane: the address asked for, why, who decides it and how it was decided.
	 * What is OFFERED comes from the request alone: its requester may withdraw it while it waits; anyone else who can
	 * read a pending request is a decider (Go shows it to the requester or to someone who may decide it, and answers
	 * `self_modification_forbidden`, `admin_tier_required` and `insufficient_rank` itself; a caller who
	 * may not decide it, or no longer may, gets 404 `email_change_request_not_found`: the pane closes, `onGone`). Approve is the one
	 * primary action; Deny takes the reason the requester reads. `staff` decides through LeadKart staff's
	 * routes and hands the answer to `onDecided` (the queue lists pending requests only, so the decided one leaves it).
	 */
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import { offers } from '#lib/api/impersonation-offered-actions.ts';
	import { ReasonConfirmDialog } from '#lib/components/feedback/index.ts';
	import { Alert, Badge, Button, DescriptionList, toast } from '#lib/components/ui/index.ts';
	import { describeError, NotFoundError } from '#lib/api/api-errors.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { attributionName, memberNamesQuery } from '#lib/features/users/index.ts';
	import { formatDateTime } from '#lib/utils/format.ts';
	import type { EmailChangeDecisions } from '../types';
	import type { EmailChangeRequest } from '../schemas';
	import { APPROVER_LABEL, emailChangeDecisionLine, emailChangeStateOf } from '../view-models';

	type Props = {
		request: EmailChangeRequest;
		/** The calls the pane makes: the member's own and their company's, or LeadKart staff's (the caller owns the mutations). */
		decisions: EmailChangeDecisions;
		/** LeadKart staff's queue (no names to read there, no withdrawing). */
		staff?: boolean;
		/** The request left the caller's queue (404 on a decision): the app closes the pane. */
		onGone?: () => void;
	};
	let { request, decisions, staff = false, onGone }: Props = $props();

	const approve = $derived(decisions.approve);
	const deny = $derived(decisions.deny);
	const withdraw = $derived(decisions.withdraw);
	let denying = $state(false);

	const mine = $derived(request.requester_membership_id === session.principal?.membershipId);
	const pending = $derived(request.state === 'pending');
	// an impersonation session withdraws and decides nothing (Go refuses all three)
	const mayWithdraw = $derived(
		pending &&
			mine &&
			!staff &&
			withdraw !== undefined &&
			offers(session.capabilities, 'POST /v1/email-change-requests/{requestId}/cancel')
	);
	const mayDecide = $derived(
		pending &&
			!mine &&
			offers(session.capabilities, 'POST /v1/email-change-requests/{requestId}/approve') &&
			offers(session.capabilities, 'POST /v1/email-change-requests/{requestId}/deny')
	);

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
			...(mine
				? [
						{
							label: pending ? 'Who decides' : 'Decided by',
							value: APPROVER_LABEL[request.approver]
						}
					]
				: []),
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
		const err = approve.error ?? withdraw?.error;
		if (!err) return null;
		return describeError(err, {
			fallback: 'The decision could not be saved. Try again.',
			status: { 403: refused.forbidden, 404: refused.notFound, 409: refused.conflict }
		});
	});

	const status = $derived(emailChangeStateOf(request));
	const decided = $derived(emailChangeDecisionLine(request));

	// Go answers a caller who may not decide the request (or no longer may) 404 `email_change_request_not_found`,
	// whatever its state: it has left their queue. The mutation already re-reads the lists; the pane closes and says so.
	const isGone = (err: unknown) =>
		err instanceof NotFoundError && err.code === 'email_change_request_not_found';
	function leave() {
		toast('That request is no longer in your queue.');
		onGone?.();
	}

	async function onApprove() {
		try {
			const answer = await approve.mutateAsync({ id: request.id });
			decisions.onDecided?.(answer);
		} catch (err) {
			if (isGone(err)) leave();
			/* anything else is said inline */
		}
	}
	async function onWithdraw() {
		try {
			await withdraw?.mutateAsync({ id: request.id });
		} catch (err) {
			if (isGone(err)) leave();
		}
	}
	async function onDeny(reason: string) {
		const vars = { id: request.id, reason };
		let answer: EmailChangeRequest | null;
		try {
			answer = await deny.mutateAsync(vars);
		} catch (err) {
			// the dialog closes with the pane; any other refusal stays in the dialog
			if (isGone(err)) return leave();
			throw err;
		}
		decisions.onDecided?.(answer);
	}
</script>

<DetailPane testId="email-change-detail" footer={mayWithdraw || mayDecide ? actions : undefined}>
	{#snippet title()}<span data-testid="email-change-title">
			Email change · {request.new_email}
		</span>{/snippet}
	{#snippet meta()}<p>{formatDateTime(request.created_at)}</p>{/snippet}
	{#snippet badge()}<Badge variant={status.variant}>{status.label}</Badge>{/snippet}

	{#if decisionFailure}
		<Alert variant="tray" tone="danger" data-testid="email-change-decision-error">
			{decisionFailure}
		</Alert>
	{/if}
	<DescriptionList items={facts} />
	{#if decided}
		<Alert variant="tray" tone={request.state === 'denied' ? 'danger' : 'neutral'}>{decided}</Alert>
	{/if}
	{#if mayDecide}
		<Alert variant="tray" tone="neutral">
			Approving changes their sign-in email for this company at once and signs them out of this
			company. Their other companies keep the old address.
		</Alert>
	{/if}
</DetailPane>

{#snippet actions()}
	{#if mayWithdraw}
		<Button variant="ghost" loading={withdraw?.isPending} onclick={onWithdraw}>Withdraw</Button>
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
