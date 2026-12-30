<script lang="ts">
	/**
	 * ReportPage: every report is this page over one `ReportEntry`. The route works out `query` (`reportParams`) from
	 * the URL and the picked ids; this draws the envelope Go answers with.
	 */
	import { untrack, type Component, type Snippet } from 'svelte';
	import { _ } from 'svelte-i18n';
	import { toast } from 'svelte-sonner';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import type { ResolvedPathname } from '$app/types';
	import { ApiError, describeError } from '#lib/api/api-errors.ts';
	import ExportAction from '#lib/components/data/ExportAction.svelte';
	import FilterBar, {
		type FilterBarField,
		type MemberFieldProps
	} from '#lib/components/data/FilterBar.svelte';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import { Alert } from '#lib/components/ui/alert/index.ts';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { EmptyState } from '#lib/components/ui/index.ts';
	import { canSee, NAV_ROUTES, type Caps } from '#lib/config/nav.ts';
	import { sheetFiles } from '#lib/hooks/use-export.svelte.ts';
	import { createListSort } from '#lib/hooks/use-list-sort.svelte.ts';
	import type { PageFilters } from '#lib/hooks/use-page-filters.svelte.ts';
	import { createUrlFilters } from '#lib/hooks/use-url-filters.svelte.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import type { ViewSource } from '#lib/features/saved-views/saved-view-source.ts';
	import { SavedViewsMenu } from '#lib/features/saved-views/index.ts';
	import { usePhoneShell } from '#lib/layouts/shell-bottom-slot.svelte.ts';
	import { requestReportExport, type QueryParams } from '../api';
	import { reportQuery } from '../queries';
	import {
		drillOf,
		periodField,
		REPORT_URL_FILTERS,
		reportAccept,
		toReportView,
		type ReportEntry,
		type ReportRowView
	} from '../view-models';
	import ReportCards from './ReportCards.svelte';
	import ReportPrint from './ReportPrint.svelte';
	import ReportTable from './ReportTable.svelte';
	import ReportTotals from './ReportTotals.svelte';

	type Props = {
		entry: ReportEntry;
		query: QueryParams;
		caps: Caps;
		inTenantContext: boolean;
		pageFilters?: PageFilters<Record<string, string | undefined>>;
		/** a component per `entry.pickers` key; a picker without one is not offered */
		pickers?: Record<string, Component<MemberFieldProps>>;
		/** replaces Export (GSTR-1's own downloads) */
		actions?: Snippet;
		/** replaces the filter bar (a GST return's month or quarter) */
		toolbar?: Snippet;
		/** heads the page instead of the route's name */
		title?: string;
		/** a second report on a page (GSTR-3B's 3.2): no period control and no buttons of its own */
		part?: boolean;
	};
	let {
		entry,
		query,
		caps,
		inTenantContext,
		pageFilters,
		pickers = {},
		actions: extraActions,
		toolbar,
		title,
		part = false
	}: Props = $props();

	// the page is keyed by its entry, so the URL schema is fixed for its life
	const accept = untrack(() => reportAccept(entry));
	const urlFilters = createUrlFilters(REPORT_URL_FILTERS, { accept });
	const framework = untrack(() => entry.framework);
	// ':asc' is Go's own order: the default, never written to the URL
	const sort = createListSort({
		options: ['', ...(framework?.columns ?? [])].flatMap((key) =>
			(key ? (['asc', 'desc'] as const) : (['asc'] as const)).map((dir) => ({
				value: `${key}:${dir}` as const,
				label: key
			}))
		)
	});
	// the saved-views menu reads a list; a report has no search box and no layout
	const viewSource = untrack(() =>
		framework
			? ({
					config: {
						key: framework.listKey,
						fields: [periodField(entry), ...entry.filters],
						saved: { url: ['from', 'to', ...entry.filters.map((f) => f.key)] }
					},
					filters: urlFilters,
					page: pageFilters,
					search: { value: '' },
					sort
				} as unknown as ViewSource['list'])
			: undefined
	);
	const phone = usePhoneShell();
	let filtersOpen = $state(false);
	// one sheet whose table scrolls inside (screen fit); open filters, or GSTR-3B's second table, take the natural height
	const fit = $derived(
		!part && entry.route !== 'reportsGstr3b' && (toolbar !== undefined || !filtersOpen)
	);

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
		// compare needs a group (Go's compare_not_supported)
		...entry.filters.filter((f) => f.key !== 'compare' || query.group)
	]);

	const report = reportQuery(() => ({ path: entry.path, query }));
	// refusals the person has to act on: a retry would not help
	const REFUSALS = ['report_too_large', 'company_not_gst_registered', 'gstin_mismatch'];
	const refusal = $derived(
		report.error instanceof ApiError && REFUSALS.includes(report.error.code ?? '')
			? report.error
			: null
	);

	// a picked seller Go no longer lets this person see: say so and drop the pick, so the report reads again
	$effect(() => {
		const error = report.error;
		if (error instanceof ApiError && error.code === 'member_not_found' && pageFilters) {
			untrack(() => {
				toast.error(describeError(error));
				pageFilters.clear('seller_id');
				pageFilters.clear('rep');
			});
		}
	});

	function drill(row: ReportRowView) {
		const group = report.data?.group;
		const opened = group
			? drillOf(entry, group, row, new URLSearchParams(page.url.search))
			: undefined;
		if (!opened) return undefined;
		return async () => {
			const { picked, search } = opened;
			const next = search.size > 0 ? `?${search}` : '';
			await goto(`${page.url.pathname}${next}` as ResolvedPathname);
			// after the navigation, so Back does not bring the pick to the grouped report
			if (picked && pageFilters) {
				pageFilters.name(picked.value, String(row.values[group as string]));
				pageFilters.set(picked.key, picked.value);
			}
		};
	}

	const pdfFile = {
		key: 'pdf',
		label: 'PDF',
		format: 'pdf' as const,
		op: `POST ${entry.path}/export` as const,
		request: () => requestReportExport(entry.path, 'pdf', query)
	};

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

<PageHeader title={title ?? $_(`nav.items.${entry.route}`)}>
	{#snippet meta()}
		{#if report.data}
			{@const view = toReportView(report.data)}
			<span class="body-sm text-muted-foreground">
				{view.periodLabel} ·
				{#if view.compareLabel}
					{$_('reports.comparedWith', { values: { period: view.compareLabel } })} ·
				{/if}
				{$_('reports.generated', { values: { at: view.generatedLabel } })}
			</span>
		{/if}
	{/snippet}
	{#snippet actions()}
		{#if viewSource}
			<SavedViewsMenu list={viewSource} />
		{/if}
		{#if part}
			<!-- the first report's buttons cover the page -->
		{:else if extraActions}
			{@render extraActions()}
		{:else}
			<ExportAction
				access={entry.exportAccess}
				{caps}
				{inTenantContext}
				files={[
					...sheetFiles(`POST ${entry.path}/export`, (format) =>
						requestReportExport(entry.path, format, query)
					),
					...(framework ? [pdfFile] : [])
				]}
			/>
		{/if}
		{#if !part}
			<Button size="sm" variant="secondary" disabled={!report.data} onclick={() => window.print()}>
				{$_('reports.print')}
			</Button>
		{/if}
	{/snippet}
</PageHeader>

<div data-app-fit={fit ? 'phone-natural' : undefined}>
	<div class="flex min-h-0 flex-col gap-(--space-fit-md)">
		{#if part}
			<!-- read by the first report's period -->
		{:else if toolbar}
			{@render toolbar()}
		{:else}
			<FilterBar {fields} {urlFilters} {pageFilters} bind:open={filtersOpen} />
		{/if}
		{#if refusal}
			<Alert variant="tray" tone="warning">
				{describeError(refusal)}
				{#if refusal.code === 'company_not_gst_registered' && canSee(caps, NAV_ROUTES.tenantSettings, inTenantContext)}
					<a href={resolve('/(app)/settings/tenant')} class="underline">
						{$_('reports.companySettings')}
					</a>
				{/if}
			</Alert>
		{:else}
			<QueryState query={report} noun="rows" isEmpty={(data) => data.row_count === 0}>
				{#snippet empty()}
					<EmptyState title={$_('reports.empty')} />
				{/snippet}
				{#snippet children(data)}
					{@const view = toReportView(data)}
					<ReportTotals {view} />
					{#if phone.current}
						<ReportCards {view} drill={view.group ? drill : undefined} />
					{:else}
						<div data-fit-fill={fit || undefined}>
							<ReportTable
								{view}
								sortable={entry.sortable ?? true}
								drill={view.group ? drill : undefined}
								onSort={framework
									? (next) => sort.set(next ? `${next.id}:${next.desc ? 'desc' : 'asc'}` : ':asc')
									: undefined}
							/>
						</div>
					{/if}
					<ReportPrint {view} filters={filterWords} />
				{/snippet}
			</QueryState>
		{/if}
	</div>
</div>
