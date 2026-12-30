<script lang="ts">
	/**
	 * One quotation, in the detail pane. A draft can be revised, rejected (with a reason) or approved; approving makes
	 * the order and opens it. An approved or rejected quotation is a record: it has no actions.
	 */
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import { ReasonConfirmDialog } from '#lib/components/feedback/index.ts';
	import LinesTable from '#lib/components/data/LinesTable.svelte';
	import LinkedRecords from '#lib/components/data/LinkedRecords.svelte';
	import { Alert, Badge, Button, DescriptionList } from '#lib/components/ui/index.ts';
	import { ACTION, P, session } from '#lib/features/auth/index.ts';
	import { offers } from '#lib/api/impersonation-offered-actions.ts';
	import { isApiError } from '#lib/api/api-errors.ts';
	import { formatDateTime } from '#lib/utils/format.ts';
	import { approveQuotationMutation, quotationQuery, rejectQuotationMutation } from '../queries';
	import {
		discountTray,
		isOpenQuotation,
		LINE_TABLE_COLUMNS,
		lineTableFooter,
		lineTableRows,
		placeOfSupplyText,
		QUOTATION_STATE_LABEL,
		quotationStateVariant,
		recordTitle
	} from '../view-models';
	import DiscountApprovalSheet from './DiscountApprovalSheet.svelte';
	import QuotationFormSheet from './QuotationFormSheet.svelte';

	// Go refuses Schedule H and H1 medicines at order confirm on the same judgement
	const LICENCE_WARNING_TEXT = {
		expired: "This customer's drug licence has expired",
		expiring_soon: "This customer's drug licence expires within 30 days",
		unknown_expiry: "This customer's drug licence has no expiry date on record",
		missing: 'No drug licence on record for this customer'
	};

	let { id }: { id: string } = $props();

	const detail = quotationQuery(() => id);
	const canManage = $derived(session.canAny(...ACTION.quotationManage));
	const mayAsk = $derived(
		canManage &&
			offers(session.capabilities, 'POST /v1/orders/quotations/{quotationId}/discount-approvals')
	);
	const approve = approveQuotationMutation();
	const reject = rejectQuotationMutation();

	let revising = $state(false);
	let rejecting = $state(false);
	let asking = $state(false);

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
		<DetailPane
			testId="quotation-detail"
			footer={canManage && isOpenQuotation(q) ? quotationActions : undefined}
			footerNote={approve.isError ? approveFailed : undefined}
		>
			{#snippet title()}<span data-testid="quotation-title">{recordTitle(q)}</span>{/snippet}
			{#snippet meta()}<p>
					Revision {q.revision_number} · {formatDateTime(q.created_at)}
				</p>{/snippet}
			{#snippet badge()}
				<Badge variant={quotationStateVariant(q.state)}>{QUOTATION_STATE_LABEL[q.state]}</Badge>
			{/snippet}

			{#if q.state === 'rejected'}
				<Alert variant="warning" title="Rejected">{q.rejection_reason}</Alert>
			{/if}
			{#if q.licence_warning && q.licence_warning !== 'none'}
				<Alert variant="tray" tone="warning" data-testid="licence-tray">
					<p>{LICENCE_WARNING_TEXT[q.licence_warning]}</p>
					{#if session.canAny(P.crmLeadsRead)}
						<p class="mt-2">
							<Button
								size="sm"
								variant="ghost"
								href={resolve('/(app)/leads/[id=uuid]', { id: q.customer_lead_id })}
							>
								Open the customer's licences
							</Button>
						</p>
					{/if}
				</Alert>
			{/if}
			{@const tray = discountTray(q)}
			{#if tray}
				<Alert variant="tray" tone={tray.tone} title={tray.title} data-testid="discount-tray">
					<p>{tray.body}</p>
					{#if (tray.mayAsk && mayAsk) || tray.requestId}
						<p class="mt-2 flex flex-wrap gap-2">
							{#if tray.mayAsk && mayAsk}
								<Button size="sm" variant="secondary" onclick={() => (asking = true)}>
									Ask for approval
								</Button>
							{/if}
							{#if tray.requestId}
								<Button
									size="sm"
									variant="ghost"
									href={resolve(
										'/(app)/approvals/[box=requestbox]/[kind=approvalkind]/[[id=uuid]]',
										{
											box: 'mine',
											kind: 'discounts',
											id: tray.requestId
										}
									)}
								>
									Open the request
								</Button>
							{/if}
						</p>
					{/if}
				</Alert>
			{/if}
			<!-- the revision and the day are the header's; the facts add what it does not say -->
			<DescriptionList
				items={[
					{ label: 'Quotation', value: q.number_display, mono: true },
					{ label: 'Customer phone', value: q.customer_phone_e164 ?? null },
					{ label: 'Place of supply', value: placeOfSupplyText(q) },
					{
						label: 'Credit terms asked',
						value: q.credit_terms_days === undefined ? null : `${q.credit_terms_days} days`
					}
				].filter((f) => f.value)}
			/>
			<LinesTable
				heading="Lines of this quotation"
				hideHeading
				testId="line-items"
				columns={LINE_TABLE_COLUMNS}
				rows={lineTableRows(q.items)}
				footer={lineTableFooter(q)}
			/>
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
		</DetailPane>

		{#snippet quotationActions()}
			<Button variant="ghost" onclick={() => (rejecting = true)}>Reject</Button>
			<span class="flex gap-2">
				<Button variant="secondary" onclick={() => (revising = true)}>Revise</Button>
				<Button loading={approve.isPending} onclick={onApprove}>Approve</Button>
			</span>
		{/snippet}
		{#snippet approveFailed()}
			<p class="text-destructive mt-2 text-sm" role="alert">
				{isApiError(approve.error) && approve.error.code === 'discount_approval_required'
					? 'The discount is above your limit. Ask for approval, then make the order.'
					: 'The quotation could not be approved. It may have changed: reload and try again.'}
			</p>
		{/snippet}

		<QuotationFormSheet quotation={q} bind:open={revising} onOpenChange={(o) => (revising = o)} />
		{#if q.discount}
			<DiscountApprovalSheet
				quotationId={q.id}
				discount={q.discount}
				bind:open={asking}
				onOpenChange={(o) => (asking = o)}
			/>
		{/if}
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
