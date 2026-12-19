<script lang="ts">
	/**
	 * Job work at a glance, in the pane beside the challans while none is open: what each worker still holds (sent less
	 * returned less consumed, with the oldest challan date so a worker nearing the one-year limit is seen), and the ITC-04
	 * return for a period, to read here or take as a CSV file. Filing the return stays on the GST portal.
	 */
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { DateRangePicker } from '#lib/components/form/index.ts';
	import { Button, toast } from '#lib/components/ui/index.ts';
	import { describeError } from '#lib/api/errors.ts';
	import { formatBps, formatDate } from '#lib/utils/format.ts';
	import { saveFile } from '#lib/utils/save-file.ts';
	import { balancesQuery, downloadItc04, itc04Query } from '../queries';
	import type { Itc04Table } from '../schemas';
	import LinesTable from '#lib/components/data/LinesTable.svelte';

	const balances = balancesQuery();
	let period = $state({ start: '', end: '' });
	let range = $state<{ from: string; to: string } | null>(null);
	const itc = itc04Query(() => range);
	// the table being fetched: Go writes one table to a file, so each has its own button
	let downloading = $state<Itc04Table | null>(null);
	// ISO dates compare as text; the picker refuses an end before the start, and this holds the buttons back too
	const ready = $derived(Boolean(period.start && period.end && period.start <= period.end));

	async function download(table: Itc04Table) {
		if (!ready) return;
		const { start: from, end: to } = period;
		downloading = table;
		try {
			const file = await downloadItc04(from, to, table);
			saveFile(file.blob, file.name ?? `itc-04-table-${table}-${from}-to-${to}.csv`);
		} catch (err) {
			// more than 10,000 rows in a table (`period_too_large`) and the rest say their own line
			toast.error(describeError(err));
		} finally {
			downloading = null;
		}
	}
</script>

<div class="stack p-4" data-testid="job-work-overview">
	<h2 class="h5">Job work</h2>

	<QueryState query={balances} noun="job-work balances">
		{#snippet children(rows)}
			{#if rows.length === 0}
				<p class="text-muted-foreground text-sm">Nothing is out with a job worker.</p>
			{:else}
				<LinesTable
					heading="With job workers"
					testId="job-work-balances"
					columns={[
						{ label: 'Worker' },
						{ label: 'Material' },
						{ label: 'Sent', figure: true },
						{ label: 'Returned', figure: true },
						{ label: 'Consumed', figure: true },
						{ label: 'Still out', figure: true },
						{ label: 'Since' }
					]}
					rows={rows.map((r) => [
						r.job_worker_name,
						`${r.description} (${r.uqc})`,
						r.qty_sent,
						r.qty_returned,
						r.qty_consumed,
						r.balance,
						r.oldest_challan_date ? formatDate(r.oldest_challan_date) : ''
					])}
				/>
			{/if}
		{/snippet}
	</QueryState>

	<section class="stack stack-tight" aria-label="ITC-04 return">
		<h3 class="h6">ITC-04 return</h3>
		<DateRangePicker label="Period" bind:valueString={period} />
		<div class="flex flex-wrap gap-2">
			<Button
				variant="secondary"
				disabled={!ready}
				onclick={() => (range = { from: period.start, to: period.end })}
			>
				Show the return
			</Button>
			<Button
				variant="secondary"
				disabled={!ready}
				loading={downloading === '4'}
				onclick={() => download('4')}
			>
				Download table 4 (CSV)
			</Button>
			<Button
				variant="secondary"
				disabled={!ready}
				loading={downloading === '5A'}
				onclick={() => download('5A')}
			>
				Download table 5A (CSV)
			</Button>
		</div>
		{#if range}
			<QueryState query={itc} noun="ITC-04 return">
				{#snippet children(r)}
					<LinesTable
						heading="Table 4: sent for job work"
						testId="itc04-sent"
						columns={[
							{ label: 'Challan' },
							{ label: 'Job worker' },
							{ label: 'GSTIN' },
							{ label: 'Description' },
							{ label: 'Goods' },
							{ label: 'GST' },
							{ label: 'Qty', figure: true }
						]}
						rows={r.sent.map((x) => [
							x.challan_no,
							x.job_worker,
							x.job_worker_gstin,
							x.description,
							x.goods_type === 'capital_goods' ? 'Capital goods' : 'Inputs',
							formatBps(x.gst_rate_bps),
							x.qty
						])}
					/>
					<LinesTable
						heading="Table 5A: received back"
						testId="itc04-received"
						columns={[
							{ label: 'Challan' },
							{ label: 'Job worker' },
							{ label: 'Description' },
							{ label: 'Nature of job work' },
							{ label: 'Returned', figure: true },
							{ label: 'Consumed', figure: true },
							{ label: 'Lost', figure: true }
						]}
						rows={r.received.map((x) => [
							x.challan_no,
							x.job_worker,
							x.description,
							x.nature_of_job_work ?? '',
							x.qty_returned,
							x.qty_consumed,
							x.qty_lost ?? 0
						])}
					/>
				{/snippet}
			</QueryState>
		{/if}
	</section>
</div>
