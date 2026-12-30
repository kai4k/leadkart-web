<script lang="ts">
	/**
	 * The member's own email change, on Account → Security: the request that is waiting (who decides it, withdraw) and
	 * the way to ask. The sign-in email is not edited here: LeadKart sends no email, so a change is decided by the
	 * company admin (LeadKart staff for an owner). The page hides this under an impersonation session, which Go refuses.
	 */
	import { resolve } from '$app/paths';
	import { describeError } from '#lib/api/api-errors.ts';
	import { Alert, Button } from '#lib/components/ui/index.ts';
	import { createDialogState } from '#lib/hooks/index.ts';
	import { myPendingEmailChangeQuery, withdrawEmailChangeMutation } from '../queries';
	import { APPROVER_IN_SENTENCE } from '../view-models';
	import RequestEmailChangeSheet from './RequestEmailChangeSheet.svelte';

	const pending = myPendingEmailChangeQuery();
	const withdraw = withdrawEmailChangeMutation();
	const sheet = createDialogState();
	const waiting = $derived(pending.data ?? null);
	// the withdraw fails inline (its mutation skips the toast while this panel watches it): Go's status says why
	const withdrawFailure = $derived(
		withdraw.error
			? describeError(withdraw.error, {
					fallback: 'The request could not be withdrawn. Try again.',
					status: {
						404: 'This request is no longer waiting.',
						409: 'This request has just been decided. Reload it.'
					}
				})
			: null
	);
</script>

<div class="stack" data-testid="email-change-panel">
	{#if waiting}
		<Alert variant="tray" tone="neutral" data-testid="email-change-pending">
			<p>
				Your request to change your sign-in email to <strong>{waiting.new_email}</strong> is waiting
				for a decision from {APPROVER_IN_SENTENCE[waiting.approver]}.
			</p>
		</Alert>
		{#if withdrawFailure}
			<Alert variant="tray" tone="danger" data-testid="email-change-withdraw-error">
				{withdrawFailure}
			</Alert>
		{/if}
		<div class="cluster">
			<Button
				variant="ghost"
				loading={withdraw.isPending}
				onclick={() => withdraw.mutate({ id: waiting.id })}
			>
				Withdraw request
			</Button>
			<Button
				variant="secondary"
				href={resolve('/(app)/approvals/[box=requestbox]/[kind=approvalkind]/[[id=uuid]]', {
					box: 'mine',
					kind: 'email-changes',
					id: waiting.id
				})}
			>
				See request
			</Button>
			<Button variant="secondary" onclick={() => sheet.show()}>Replace request</Button>
		</div>
	{:else}
		<p class="body-sm text-muted-foreground">
			Your sign-in email is changed by an admin. Ask for a new one and your company admin decides it
			(LeadKart support for a company owner).
		</p>
		<div>
			<Button variant="secondary" onclick={() => sheet.show()}>Request email change</Button>
		</div>
	{/if}
</div>

<RequestEmailChangeSheet bind:open={sheet.open} onOpenChange={sheet.onOpenChange} />
