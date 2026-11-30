<script lang="ts">
	/**
	 * Job work at a glance, in the pane beside the challans while none is open: what each worker still holds (sent less
	 * returned less consumed, with the oldest challan date so a worker nearing the one-year limit is seen), and the ITC-04
	 * return for a period, to read here or take as a CSV file. Filing the return stays on the GST portal.
	 */
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { DatePicker } from '#lib/components/form/index.ts';
	import { Button, toast } from '#lib/components/ui/index.ts';
	import { describeError } from '#lib/api/errors.ts';
	import { formatDate } from '#lib/utils/format.ts';
	import { balancesQuery, downloadItc04, itc04Query } from '../queries';
	import LinesTable from '#lib/components/data/LinesTable.svelte';

	const balances = balancesQuery();
	let from = $state('');
	let to = $state('');
	let range = $state<{ from: string; to: string } | null>(null);
	const itc = itc04Query(() => range);
	let downloading = $state(false);

	async function download() {
		if (!from || !to) return;
		downloading = true;
		try {
			const blob = await downloadItc04(from, to);
			const url = URL.createObjectURL(blob);
			const link = document.createElement('a');
			link.href = url;
			link.download = `itc-04-${from}-to-${to}.csv`;
			link.click();
			URL.revokeObjectURL(url);
		} catch (err) {
			toast.error(describeError(err));
		} finally {
			downloading = false;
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
		<div class="grid grid-cols-2 gap-3">
			<DatePicker label="From" bind:valueString={from} />
			<DatePicker label="To" bind:valueString={to} />
		</div>
		<div class="flex gap-2">
			<Button variant="secondary" disabled={!from || !to} onclick={() => (range = { from, to })}
				>Show the return</Button
			>
			<Button disabled={!from || !to} loading={downloading} onclick={download}>Download CSV</Button>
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
							{ label: 'Qty', figure: true }
						]}
						rows={r.sent.map((x) => [
							x.challan_no,
							x.job_worker,
							x.job_worker_gstin,
							x.description,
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
							{ label: 'Returned', figure: true },
							{ label: 'Consumed', figure: true }
						]}
						rows={r.received.map((x) => [
							x.challan_no,
							x.job_worker,
							x.description,
							x.qty_returned,
							x.qty_consumed
						])}
					/>
				{/snippet}
			</QueryState>
		{/if}
	</section>
</div>
