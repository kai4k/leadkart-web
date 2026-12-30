<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { REPORTS } from '#lib/features/reports/report-catalogue.ts';
	import {
		Gstr1Downloads,
		ReportPage,
		ReturnPeriodField
	} from '#lib/features/reports/reports-screens.ts';
	import { GSTR1_SECTION_KEYS, reportParams } from '#lib/features/reports/index.ts';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import { businessDay } from '#lib/utils/business-time.ts';
	import type { PageProps } from './$types';

	let { data, params }: PageProps = $props();

	const entry = REPORTS['gstr-1'];
	const section = $derived(params.section ?? 'summary');
	const query = $derived(
		reportParams(entry, page.url.searchParams, { section }, businessDay(new Date()))
	);
	// the period stays with the person from section to section
	const sections = $derived(
		(Object.keys(GSTR1_SECTION_KEYS) as (keyof typeof GSTR1_SECTION_KEYS)[]).map((key) => ({
			href:
				resolve('/(app)/reports/gstr-1/[[section=gstr1section]]', { section: key }) +
				page.url.search,
			label: $_(GSTR1_SECTION_KEYS[key])
		}))
	);
</script>

<SectionNav items={sections} label={$_('reports.gstr1.label')} />
<ReportPage {entry} {query} caps={data.capabilities} inTenantContext={data.inTenantContext}>
	{#snippet toolbar()}
		<ReturnPeriodField from={String(query.from)} to={String(query.to)} />
	{/snippet}
	{#snippet actions()}
		<Gstr1Downloads
			{query}
			sectionLabel={section === 'summary' ? undefined : $_(GSTR1_SECTION_KEYS[section])}
			caps={data.capabilities}
			inTenantContext={data.inTenantContext}
		/>
	{/snippet}
</ReportPage>
