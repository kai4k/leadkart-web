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
	import { formatDate, formatMoney } from '#lib/utils/format.ts';
	import { challanQuery } from '../queries';
	import type { Challan } from '../schemas';
	import { challanOutstanding, challanTone } from '../view-models';
	import LinesTable from '#lib/components/data/LinesTable.svelte';

	let { id }: { id: string } = $props();

	// the sheet is fetched the first time it is opened
	const receiptSheet = () => import('./ChallanReceiptFormSheet.svelte');

	const query = challanQuery(() => id);
	const receive = createDialogState();
	const mayManage = $derived(session.canAny(P.purchaseJobworkManage));

	const facts = (c: Challan): DescriptionItem[] => [
		{ label: 'Job worker', value: c.job_worker_name },
		{ label: 'Challan date', value: formatDate(c.challan_date) },
		{ label: 'Due back by', value: formatDate(c.return_due_on) },
		{ label: 'Value sent', value: formatMoney(c.total_value_paise) },
		{ label: 'Still out', value: String(challanOutstanding(c)) },
		...(c.purpose
			? [{ label: 'Purpose', value: c.purpose, span: 2 as const, multiline: true }]
			: [])
	];
</script>

<QueryState {query} noun="challan" notFound="This challan doesn't exist or you don't have access.">
	{#snippet children(c)}
		{@const tone = challanTone(c.state)}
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
					{ label: 'Still out', figure: true }
				]}
				rows={c.lines.map((l) => [
					`${l.description} (${l.uqc})`,
					l.qty_sent,
					l.qty_returned,
					l.qty_consumed,
					l.balance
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
						r.fg_description ? `${r.fg_description} × ${r.fg_qty}` : ''
					])}
				/>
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
			{#if mayManage && c.state === 'open'}
				<Button onclick={() => receive.show()}>Receive from job worker</Button>
			{/if}
		{/snippet}

		<LazyComponent
			load={receiptSheet}
			when={receive.open}
			onerror={() => (receive.open = false)}
			props={{ open: receive.open, onOpenChange: receive.onOpenChange, challan: c }}
		/>
	{/snippet}
</QueryState>
