<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { resolve } from '$app/paths';
	import SettingsFrame from '#lib/layouts/SettingsFrame.svelte';
	import { loadMissingFieldsTray } from '#lib/components/feedback/lazy.ts';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import ImportAction from '#lib/components/data/ImportAction.svelte';
	import { canSee, NAV_ROUTES, type NavRoute } from '#lib/config/nav.ts';
	import { Badge } from '#lib/components/ui/index.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { tenantDisplayName, tenantStatus } from '#lib/features/tenant/view-models.ts';
	import type { LayoutData } from './$types';

	/**
	 * Company settings: the sections (profile, statutory IDs, contact, business rules, bank accounts, GST rates,
	 * security, preferences, activity) on the settings frame, each a sub-route rendered into {@render children()}.
	 *
	 * The company comes from +layout.server.ts (form-shaped routes: load functions + form actions).
	 * The business rules, the bank accounts and the GST rates read their own Go resources, so each appears only for
	 * a caller its nav entry lets in. Import a workbook (any kind's import permission) is the area's one header action. What the
	 * profile misses (an import, or a company never finished) is named above every
	 * section with what it blocks; the shared tray, fetched only when a gap is there.
	 */
	let { children, data }: { children: import('svelte').Snippet; data: LayoutData } = $props();

	// a section that reads its own Go resource shows by its nav entry: the rule its route guard reads
	const opens = (route: NavRoute) => canSee(session.capabilities, route, session.inTenantContext);

	const tenantData = $derived(data.tenant);
	const badge = $derived(tenantStatus(tenantData.status));

	const tabs = $derived([
		{ href: resolve('/(app)/settings/tenant/profile'), label: $_('pages.tenant.tabs.profile') },
		{
			href: resolve('/(app)/settings/tenant/statutory'),
			label: $_('pages.tenant.tabs.statutory')
		},
		{ href: resolve('/(app)/settings/tenant/contact'), label: $_('pages.tenant.tabs.contact') },
		...(opens(NAV_ROUTES.tenantLicences)
			? [
					{
						href: resolve('/(app)/settings/tenant/licences'),
						label: $_('pages.tenant.tabs.licences')
					}
				]
			: []),
		...(opens(NAV_ROUTES.tenantRules)
			? [{ href: resolve('/(app)/settings/tenant/rules'), label: $_('pages.tenant.tabs.rules') }]
			: []),
		...(opens(NAV_ROUTES.tenantDocuments)
			? [
					{
						href: resolve('/(app)/settings/tenant/documents'),
						label: $_('pages.tenant.tabs.documents')
					}
				]
			: []),
		...(opens(NAV_ROUTES.tenantBankAccounts)
			? [
					{
						href: resolve('/(app)/settings/tenant/bank-accounts'),
						label: $_('pages.tenant.tabs.bankAccounts')
					}
				]
			: []),
		...(opens(NAV_ROUTES.tenantGstRates)
			? [
					{
						href: resolve('/(app)/settings/tenant/gst-rates'),
						label: $_('pages.tenant.tabs.gstRates')
					}
				]
			: []),
		...(opens(NAV_ROUTES.tenantDrugSchedules)
			? [
					{
						href: resolve('/(app)/settings/tenant/drug-schedules'),
						label: $_('pages.tenant.tabs.drugSchedules')
					}
				]
			: []),
		{ href: resolve('/(app)/settings/tenant/security'), label: $_('pages.tenant.tabs.security') },
		{
			href: resolve('/(app)/settings/tenant/preferences'),
			label: $_('pages.tenant.tabs.preferences')
		},
		...(opens(NAV_ROUTES.tenantActivity)
			? [
					{
						href: resolve('/(app)/settings/tenant/activity'),
						label: $_('pages.tenant.tabs.activity')
					}
				]
			: [])
	]);
	const crumbs = $derived([
		{ label: $_('pages.crumbs.settings') },
		{ label: $_('nav.items.tenantSettings') }
	]);
</script>

<svelte:head>
	<title>Tenant Settings · LeadKart</title>
</svelte:head>

<SettingsFrame
	items={tabs}
	label={$_('pages.tenant.sections')}
	title={tenantDisplayName(tenantData)}
	description={$_('pages.tenant.description')}
	{crumbs}
>
	{#snippet meta()}
		<Badge variant={badge.variant}>{badge.label}</Badge>
	{/snippet}
	{#if tenantData.missing_fields.length > 0}
		<LazyComponent
			load={loadMissingFieldsTray}
			props={{
				kind: 'company',
				gaps: tenantData.missing_fields,
				title: 'Missing from the company profile'
			}}
		/>
	{/if}
	{#snippet actions()}
		<ImportAction
			route={NAV_ROUTES.companyImport}
			caps={session.capabilities}
			inTenantContext={session.inTenantContext}
			href={resolve('/(app)/settings/import')}
			label="Import a workbook"
		/>
	{/snippet}
	{@render children()}
</SettingsFrame>
