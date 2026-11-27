<script lang="ts">
	/**
	 * One quotation, in the detail pane. A draft can be revised, rejected (with a reason) or approved; approving makes
	 * the order and opens it. An approved or rejected quotation is a record: it has no actions.
	 */
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import ActionFooter from '#lib/components/form/ActionFooter.svelte';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import { ReasonConfirmDialog } from '#lib/components/feedback/index.ts';
	import LinkedRecords from '#lib/components/data/LinkedRecords.svelte';
	import { Alert, Badge, Button, DescriptionList } from '#lib/components/ui/index.ts';
	import { ACTION, P, session } from '#lib/features/auth/index.ts';
	import { formatDateTime } from '#lib/utils/format.ts';
	import { approveQuotationMutation, quotationQuery, rejectQuotationMutation } from '../queries';
	import {
		isOpenQuotation,
		QUOTATION_STATE_LABEL,
		quotationStateVariant,
		recordTitle
	} from '../view-models';
	import LineItemsTable from './LineItemsTable.svelte';
	import QuotationFormSheet from './QuotationFormSheet.svelte';

	let { id }: { id: string } = $props();

	const detail = quotationQuery(() => id);
	const canManage = $derived(session.canAny(...ACTION.quotationManage));
	const approve = approveQuotationMutation();
	const reject = rejectQuotationMutation();

	let revising = $state(false);
	let rejecting = $state(false);

	async function onApprove() {
		const made = await approve.mutateAsync({ id }).catch(() => null);
		if (made)
			// not-a-guard: opens the order the approval made
			void goto(
				resolve('/(app)/orders/[kind=orderkind]/[[id=uuid]]', { kind: 'orders', id: made.order_id })
			);
	}

	const refused = {
		failed: 'The quotation could not be rejected. Try again.',
		forbidden: 'You cannot reject this quotation.',
		notFound: 'This quotation is no longer available to you.',
		conflict: 'This quotation has just changed. Reload it and try again.'
	};
</script>

<QueryState
	query={detail}
	noun="quotation"
	notFound="This quotation is no longer available to you."
>
	{#snippet children(q)}
		<div class="flex min-h-full flex-col" data-testid="quotation-detail">
			<div class="flex flex-1 flex-col gap-4 p-4">
				<header class="flex items-start gap-3">
					<div class="min-w-0 flex-1">
						<h2 class="h5 truncate" data-testid="quotation-title">{recordTitle(q)}</h2>
						<p class="text-muted-foreground text-meta">
							Revision {q.revision_number} · {formatDateTime(q.created_at)}
						</p>
					</div>
					<Badge variant={quotationStateVariant(q.state)}>{QUOTATION_STATE_LABEL[q.state]}</Badge>
				</header>

				{#if q.state === 'rejected'}
					<Alert variant="warning" title="Rejected">{q.rejection_reason}</Alert>
				{/if}
				<!-- the revision and the day are the header's; the facts add what it does not say -->
				<DescriptionList
					items={[
						{ label: 'Quotation', value: q.number_display, mono: true },
						{ label: 'Customer phone', value: q.customer_phone_e164 ?? null }
					].filter((f) => f.value)}
				/>
				<LineItemsTable items={q.items} caption="Lines of this quotation" />
				<LinkedRecords
					label="Related records"
					items={session.canAny(P.crmLeadsRead)
						? [
								{
									href: resolve('/(app)/leads/[id=uuid]', { id: q.customer_lead_id }),
									label: q.customer_name,
									app: 'leads'
								}
							]
						: []}
				/>
			</div>

			{#if canManage && isOpenQuotation(q)}
				<div class="bg-card border-border sticky bottom-0 border-t px-4 py-3">
					<ActionFooter align="between" stack="none">
						<Button variant="ghost" onclick={() => (rejecting = true)}>Reject</Button>
						<span class="flex gap-2">
							<Button variant="secondary" onclick={() => (revising = true)}>Revise</Button>
							<Button loading={approve.isPending} onclick={onApprove}>Approve</Button>
						</span>
					</ActionFooter>
					{#if approve.isError}
						<p class="text-destructive mt-2 text-sm" role="alert">
							The quotation could not be approved. It may have changed: reload and try again.
						</p>
					{/if}
				</div>
			{/if}
		</div>

		<QuotationFormSheet quotation={q} bind:open={revising} onOpenChange={(o) => (revising = o)} />
		<ReasonConfirmDialog
			bind:open={rejecting}
			onOpenChange={(o) => (rejecting = o)}
			title="Reject this quotation"
			description="The customer is told it was not accepted. It stays on record."
			confirmLabel="Reject"
			variant="danger"
			reasonLabel="Why is it rejected?"
			messages={refused}
			onConfirm={async (reason) => {
				await reject.mutateAsync({ id: q.id, reason });
			}}
		/>
	{/snippet}
</QueryState>
