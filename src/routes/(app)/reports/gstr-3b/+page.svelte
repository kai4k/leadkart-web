<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { page } from '$app/state';
	import ExportAction from '#lib/components/data/ExportAction.svelte';
	import { REPORTS } from '#lib/features/reports/report-catalogue.ts';
	import { ReportPage, ReturnPeriodField } from '#lib/features/reports/reports-screens.ts';
	import { reportParams, requestReportExport } from '#lib/features/reports/index.ts';
	import NestedPageHeaders from '#lib/layouts/NestedPageHeaders.svelte';
	import { businessDay } from '#lib/utils/business-time.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const entry = REPORTS['gstr-3b'];
	const period = $derived(reportParams(entry, page.url.searchParams, {}, businessDay(new Date())));
	// Go's Excel holds both tables; a CSV holds the one named
	const files = $derived(
		(
			[
				['csv31', 'reports.gstr3b.files.csv31', 'csv', '3.1'],
				['csv32', 'reports.gstr3b.files.csv32', 'csv', '3.2'],
				['xlsx', 'reports.gstr3b.files.xlsx', 'xlsx', undefined]
			] as const
		).map(([key, label, format, section]) => ({
			key,
			format,
			op: `POST ${entry.path}/export` as const,
			label: $_(label),
			request: () =>
				requestReportExport(entry.path, format, section ? { ...period, section } : period)
		}))
	);
</script>

<ReportPage
	{entry}
	query={{ ...period, section: '3.1' }}
	title={$_('reports.gstr3b.part31')}
	caps={data.capabilities}
	inTenantContext={data.inTenantContext}
>
	{#snippet toolbar()}
		<ReturnPeriodField from={String(period.from)} to={String(period.to)} />
	{/snippet}
	{#snippet actions()}
		<ExportAction
			access={entry.exportAccess}
			caps={data.capabilities}
			inTenantContext={data.inTenantContext}
			{files}
		/>
	{/snippet}
</ReportPage>
<NestedPageHeaders>
	<ReportPage
		{entry}
		part
		query={{ ...period, section: '3.2' }}
		title={$_('reports.gstr3b.part32')}
		caps={data.capabilities}
		inTenantContext={data.inTenantContext}
	/>
</NestedPageHeaders>
