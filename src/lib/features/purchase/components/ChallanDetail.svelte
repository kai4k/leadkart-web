<script lang="ts">
	/**
	 * One job-work challan: the material sent, what has come back and been consumed per line, what is still with the
	 * worker, and the date it is due back (the goods must return within a year, or the return is reported as a supply).
	 * A challan closes by itself when nothing is left out.
	 */
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import {
		Badge,
		Button,
		DescriptionList,
		type DescriptionItem
	} from '#lib/components/ui/index.ts';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { loadDocumentActions } from '#lib/features/documents/index.ts';
	import { createDialogState } from '#lib/hooks/index.ts';
	import { createCommandSubmit } from '#lib/api/command-submit.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { formatDate, formatDateTime, formatMoney } from '#lib/utils/format.ts';
	import { cancelChallanMutation, cancelChallanReceiptMutation, challanQuery } from '../queries';
	import type { Challan } from '../schemas';
	import { challanOutstanding, challanTone } from '../view-models';
	import ReasonAction from './ReasonAction.svelte';
	import LinesTable from '#lib/components/data/LinesTable.svelte';

	let { id }: { id: string } = $props();

	// the sheet is fetched the first time it is opened
	const receiptSheet = () => import('./ChallanReceiptFormSheet.svelte');

	const query = challanQuery(() => id);
	const receive = createDialogState();
	const mayManage = $derived(session.canAny(P.purchaseJobworkManage));

	const cancel = cancelChallanMutation();
	const cancelling = createDialogState();
	useResetOnChange(() => cancelling.open, cancel);
	const submitCancel = createCommandSubmit(cancel, () => cancelling.open);
	const cancelReceipt = cancelChallanReceiptMutation();
	let receiptNo = $state<number>();
	useResetOnChange(() => receiptNo, cancelReceipt);
	const submitReceiptCancel = createCommandSubmit(cancelReceipt, () => receiptNo !== undefined);

	const facts = (c: Challan): DescriptionItem[] => [
		{ label: 'Job worker', value: c.job_worker_name },
		{ label: 'Challan date', value: formatDate(c.challan_date) },
		{ label: 'Due back by', value: formatDate(c.return_due_on) },
		{ label: 'Value sent', value: formatMoney(c.total_value_paise) },
		...(c.state === 'cancelled'
			? [
					{
						label: 'Cancelled',
						value: `${formatDateTime(c.cancelled_at ?? '')}: ${c.cancel_reason}`,
						span: 2 as const,
						multiline: true
					}
				]
			: [{ label: 'Still out', value: String(challanOutstanding(c)) }]),
		...(c.purpose
			? [{ label: 'Purpose', value: c.purpose, span: 2 as const, multiline: true }]
			: [])
	];
</script>

<QueryState {query} noun="challan" notFound="This challan doesn't exist or you don't have access.">
	{#snippet children(c)}
		{@const tone = challanTone(c.state)}
		{@const live = c.receipts.filter((r) => !r.cancelled_at)}
		<DetailPane testId="job-work-challan-detail" footer={challanFooter}>
			{#snippet title()}{c.number} · {c.job_worker_name}{/snippet}
			{#snippet meta()}<p>Job-work challan · {formatDate(c.challan_date)}</p>{/snippet}
			{#snippet badge()}<Badge variant={tone.variant}>{tone.label}</Badge>{/snippet}

			<DescriptionList items={facts(c)} />

			<LinesTable
				heading="Material"
				testId="challan-lines-table"
				columns={[
					{ label: 'Item' },
					{ label: 'Sent', figure: true },
					{ label: 'Returned', figure: true },
					{ label: 'Consumed', figure: true },
					...(c.state === 'cancelled' ? [] : [{ label: 'Still out', figure: true }])
				]}
				rows={c.lines.map((l) => [
					`${l.description} (${l.uqc})`,
					l.qty_sent,
					l.qty_returned,
					l.qty_consumed,
					...(c.state === 'cancelled' ? [] : [l.balance])
				])}
			/>

			{#if c.receipts.length > 0}
				<LinesTable
					heading="Received back"
					testId="challan-receipts-table"
					columns={[
						{ label: 'Receipt' },
						{ label: 'Date' },
						{ label: 'Worker ref' },
						{ label: 'Finished goods' }
					]}
					rows={c.receipts.map((r) => [
						`#${r.receipt_no}`,
						formatDate(r.received_on),
						r.challan_ref,
						r.cancelled_at
							? `Cancelled: ${r.cancel_reason}`
							: r.fg_description
								? `${r.fg_description} × ${r.fg_qty}`
								: ''
					])}
				/>
				{#if mayManage && c.state !== 'cancelled' && live.length > 0}
					<div class="flex flex-wrap gap-2">
						{#each live as r (r.receipt_no)}
							<Button variant="ghost" onclick={() => (receiptNo = r.receipt_no)}>
								Cancel receipt #{r.receipt_no}
							</Button>
						{/each}
					</div>
				{/if}
			{/if}
		</DetailPane>

		{#snippet challanFooter()}
			<LazyComponent
				load={loadDocumentActions}
				props={{
					source: { kind: 'job-work-challan', id },
					title: 'Job-work challan',
					number: c.number,
					canShare: true
				}}
			/>
			{#if mayManage && c.state !== 'cancelled' && live.length === 0}
				<Button variant="ghost" onclick={() => cancelling.show()}>Cancel challan</Button>
			{/if}
			{#if mayManage && c.state === 'open'}
				<Button onclick={() => receive.show()}>Receive from job worker</Button>
			{/if}
		{/snippet}

		<ReasonAction
			bind:open={cancelling.open}
			onOpenChange={cancelling.onOpenChange}
			title="Cancel challan {c.number}"
			description="For a challan entered wrongly. The material comes back into store; the challan stays on record as cancelled."
			confirmLabel="Cancel challan"
			onConfirm={async (reason) => {
				await submitCancel({ id, reason });
			}}
		/>
		<ReasonAction
			open={receiptNo !== undefined}
			onOpenChange={(open) => {
				if (!open) receiptNo = undefined;
			}}
			title="Cancel receipt #{receiptNo}"
			description="For a receipt entered wrongly. What it brought back is with the job worker again."
			confirmLabel="Cancel receipt #{receiptNo}"
			onConfirm={async (reason) => {
				if (receiptNo !== undefined) await submitReceiptCancel({ id, receiptNo, reason });
			}}
		/>

		<LazyComponent
			load={receiptSheet}
			when={receive.open}
			onerror={() => (receive.open = false)}
			props={{ open: receive.open, onOpenChange: receive.onOpenChange, challan: c }}
		/>
	{/snippet}
</QueryState>
