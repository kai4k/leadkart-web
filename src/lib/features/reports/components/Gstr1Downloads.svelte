<script lang="ts">
	/** GSTR-1's files: the portal's JSON and the Excel hold every section; the offline tool takes one CSV per section. */
	import { _ } from 'svelte-i18n';
	import ExportAction from '#lib/components/data/ExportAction.svelte';
	import { EXPORT_ACCESS, type Caps } from '#lib/config/nav.ts';
	import { requestReportExport } from '../api';
	import { gstr1Files } from '../view-models';

	let {
		query,
		sectionLabel,
		caps,
		inTenantContext
	}: {
		query: Record<string, string>;
		/** the open section's name; none on the summary, which the offline tool does not take */
		sectionLabel?: string;
		caps: Caps;
		inTenantContext: boolean;
	} = $props();

	const LABELS = {
		json: 'reports.gstr1.files.json',
		csv: 'reports.gstr1.files.csv',
		xlsx: 'reports.gstr1.files.xlsx'
	} as const;

	const files = $derived(
		gstr1Files(query).map(({ format, params }) => ({
			key: format,
			format,
			op: 'POST /v1/orders/reports/gstr-1-returns/export' as const,
			label: $_(LABELS[format], { values: { section: sectionLabel ?? '' } }),
			request: () => requestReportExport('/v1/orders/reports/gstr-1-returns', format, params)
		}))
	);
</script>

<ExportAction access={EXPORT_ACCESS.gstReports} {caps} {inTenantContext} {files} />
