<script lang="ts">
	import { page } from '$app/state';
	/**
	 * Daily reports: one's own, the ones waiting for review and every one in reach, each beside its list.
	 * The pane is state, so no id reaches the address.
	 */
	import ExportAction from '#lib/components/data/ExportAction.svelte';
	import ListPane from '#lib/components/data/ListPane.svelte';
	import StatusListRow from '#lib/components/data/StatusListRow.svelte';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import { Select } from '#lib/components/form/index.ts';
	import { Button, EmptyState } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { EXPORT_ACCESS } from '#lib/config/nav.ts';
	import { createPaneSelection } from '#lib/hooks/index.ts';
	import { sheetFiles } from '#lib/hooks/use-export.svelte.ts';
	import { Icon, Inbox, Plus } from '#lib/icons/index.ts';
	import { businessDay } from '#lib/utils/business-time.ts';
	import { REPORT_PANE } from '../panes';
	import { exportReports } from '../api';
	import { reportList, todayQuery } from '../queries';
	import type { ReportBox } from '../schemas';
	import { reportRow } from '../view-models';
	import DailyReportDetail from './DailyReportDetail.svelte';
	import ReportDialog from './ReportDialog.svelte';

	const writer = $derived(session.can(P.peopleReportsSubmit));
	const boxes = $derived([
		{ value: 'mine', label: 'My reports' },
		...(session.can(P.peopleReportsReview) ? [{ value: 'to_review', label: 'To review' }] : []),
		...(session.canAny(P.peopleReportsReadTeam, P.peopleReportsReadAll)
			? [{ value: 'all', label: 'All reports' }]
			: [])
	]);
	// Home's queue line opens this box
	let box = $state<ReportBox>(
		page.url.searchParams.get('box') === 'to_review' ? 'to_review' : 'mine'
	);
	let writing = $state(false);

	const reports = reportList(() => box);
	const today = todayQuery(() => writer);
	const offered = $derived(writer && today.data?.report_mode !== 'off');
	const selection = createPaneSelection(REPORT_PANE);

	/** Today's report already written opens; otherwise the dialog. */
	function write() {
		const existing = today.data?.report;
		if (existing) selection.open(existing.id);
		else writing = true;
	}
</script>

<PageHeader title="Daily reports" />

<div data-app-fit>
	<AppFrame bind:detailOpen={selection.detailOpen} detailTitle="Report">
		{#snippet list()}
			<ListPane
				list={reports}
				app="team"
				title="Daily reports"
				noun="reports"
				testId="daily-reports"
				rowKey={(r) => r.id}
				empty={{ title: 'No reports', description: 'Daily reports show here.' }}
				action={offered ? add : undefined}
				{toolbar}
			>
				{#snippet row(r)}
					<StatusListRow
						row={reportRow(r, box)}
						onclick={() => selection.open(r.id)}
						current={r.id === selection.id}
					/>
				{/snippet}
			</ListPane>
		{/snippet}

		{#snippet detail()}
			{#if selection.id}
				{#key selection.id}<DailyReportDetail id={selection.id} />{/key}
			{:else}
				<EmptyState
					icon={Inbox}
					title="Pick a report"
					description="Its notes, figures and review open here."
				/>
			{/if}
		{/snippet}
	</AppFrame>
</div>

{#snippet toolbar()}
	{#if boxes.length > 1}
		<Select
			label="Show"
			srLabel
			bind:value={() => box, (v) => (box = v as ReportBox)}
			options={boxes}
		/>
	{/if}
	<ExportAction
		access={EXPORT_ACCESS.dailyReports}
		caps={session.capabilities}
		inTenantContext={session.inTenantContext}
		files={sheetFiles('POST /v1/people/daily-reports/export', (format) =>
			exportReports(box, format)
		)}
	/>
{/snippet}

{#snippet add()}
	<Button size="sm" onclick={write}>
		<Icon icon={Plus} size="xs" /> Write report
	</Button>
{/snippet}

<ReportDialog
	open={writing}
	onOpenChange={(o) => (writing = o)}
	today={today.data?.business_date ?? businessDay(new Date())}
	onCreated={(id) => selection.open(id)}
/>
