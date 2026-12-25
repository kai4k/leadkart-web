<script lang="ts">
	/**
	 * ReportPage: every report is this page over one `ReportEntry`. The route works out `query` (`reportParams`) from
	 * the URL and the picked ids; this draws the envelope Go answers with.
	 */
	import { untrack, type Component, type Snippet } from 'svelte';
	import { _ } from 'svelte-i18n';
	import { toast } from 'svelte-sonner';
	import { ApiError, describeError } from '#lib/api/errors.ts';
	import ExportAction from '#lib/components/data/ExportAction.svelte';
	import FilterBar, {
		type FilterBarField,
		type MemberFieldProps
	} from '#lib/components/data/FilterBar.svelte';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import { Alert } from '#lib/components/ui/alert/index.ts';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { EmptyState } from '#lib/components/ui/index.ts';
	import type { Caps } from '#lib/config/nav.ts';
	import { sheetFiles } from '#lib/hooks/use-export.svelte.ts';
	import type { PageFilters } from '#lib/hooks/use-page-filters.svelte.ts';
	import { createUrlFilters } from '#lib/hooks/use-url-filters.svelte.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import { usePhoneShell } from '#lib/layouts/shell-bottom-slot.svelte.ts';
	import { requestReportExport, type QueryParams } from '../api';
	import { reportQuery } from '../queries';
	import { periodField, reportUrlSchema, toReportView, type ReportEntry } from '../view-models';
	import ReportCards from './ReportCards.svelte';
	import ReportPrint from './ReportPrint.svelte';
	import ReportTable from './ReportTable.svelte';
	import ReportTotals from './ReportTotals.svelte';

	type Props = {
		entry: ReportEntry;
		query: QueryParams;
		caps: Caps;
		inTenantContext: boolean;
		/** the printed page's company name */
		company?: string;
		pageFilters?: PageFilters<Record<string, string | undefined>>;
		/** a component per `entry.pickers` key; a picker without one is not offered */
		pickers?: Record<string, Component<MemberFieldProps>>;
		/** replaces Export (GSTR-1's own downloads) */
		actions?: Snippet;
	};
	let {
		entry,
		query,
		caps,
		inTenantContext,
		company,
		pageFilters,
		pickers = {},
		actions: extraActions
	}: Props = $props();

	// the page is keyed by its entry, so the URL schema is fixed for its life
	const { schema, accept } = untrack(() => reportUrlSchema(entry));
	const urlFilters = createUrlFilters(schema, { accept });
	const phone = usePhoneShell();
	let filtersOpen = $state(true);

	const fields = $derived<FilterBarField[]>([
		periodField(entry),
		...(entry.pickers ?? []).flatMap(({ key, label }) =>
			pickers[key]
				? [
						{
							key,
							label,
							type: 'member' as const,
							member: { component: pickers[key], multiple: false }
						}
					]
				: []
		),
		...entry.filters
	]);

	const report = reportQuery(() => ({ path: entry.path, query }));
	const tooLarge = $derived(
		report.error instanceof ApiError && report.error.code === 'report_too_large'
	);

	// a picked seller Go no longer lets this person see: say so and drop the pick, so the report reads again
	$effect(() => {
		const error = report.error;
		if (error instanceof ApiError && error.code === 'member_not_found' && pageFilters) {
			untrack(() => {
				toast.error(describeError(error));
				pageFilters.clear('seller');
			});
		}
	});

	// the filters in words, for paper
	const filterWords = $derived(
		[
			...urlFilters.activeChips
				.filter((chip) => chip.key !== 'from' && chip.key !== 'to')
				.map((chip) => {
					const field = entry.filters.find((f) => f.key === chip.key);
					const value = field?.options?.find((o) => o.value === chip.value)?.label ?? chip.value;
					return `${chip.label}: ${value}`;
				}),
			...(pageFilters?.chips ?? []).map((chip) => `${chip.label}: ${chip.value}`)
		].join(', ')
	);
</script>

<PageHeader title={$_(`nav.items.${entry.route}`)}>
	{#snippet meta()}
		{#if report.data}
			{@const view = toReportView(report.data)}
			<span class="body-sm text-muted-foreground">
				{view.periodLabel} · {$_('reports.generated', { values: { at: view.generatedLabel } })}
			</span>
		{/if}
	{/snippet}
	{#snippet actions()}
		{#if extraActions}
			{@render extraActions()}
		{:else}
			<ExportAction
				access={entry.exportAccess}
				{caps}
				{inTenantContext}
				files={sheetFiles((format) => requestReportExport(entry.path, format, query))}
			/>
		{/if}
		<Button size="sm" variant="secondary" disabled={!report.data} onclick={() => window.print()}>
			{$_('reports.print')}
		</Button>
	{/snippet}
</PageHeader>

<FilterBar {fields} {urlFilters} {pageFilters} bind:open={filtersOpen} />
{#if tooLarge}
	<Alert variant="tray" tone="warning">{describeError(report.error)}</Alert>
{:else}
	<QueryState query={report} noun="rows" isEmpty={(data) => data.row_count === 0}>
		{#snippet empty()}
			<EmptyState title={$_('reports.empty')} />
		{/snippet}
		{#snippet children(data)}
			{@const view = toReportView(data)}
			<ReportTotals {view} />
			{#if phone.current}
				<ReportCards {view} />
			{:else}
				<ReportTable {view} sortable={entry.sortable ?? true} />
			{/if}
			<ReportPrint {view} {company} filters={filterWords} />
		{/snippet}
	</QueryState>
{/if}
