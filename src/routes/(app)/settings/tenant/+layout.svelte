<script lang="ts">
	import { _ } from 'svelte-i18n';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import SettingsFrame from '#lib/layouts/SettingsFrame.svelte';
	import { page } from '$app/state';
	import { Badge } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { tenantDisplayName, tenantStatus } from '#lib/features/tenant/view-models.ts';
	import type { LayoutData } from './$types';

	/**
	 * Company settings: the sections (profile, statutory IDs, contact, business rules, security, preferences,
	 * activity) on the settings frame, each a sub-route rendered into {@render children()}.
	 *
	 * The company comes from +layout.server.ts (form-shaped routes: load functions + form actions).
	 * The business rules are the one section that reads Go's commerce policy itself, so it appears only for
	 * a caller who may read it.
	 */
	let { children, data }: { children: import('svelte').Snippet; data: LayoutData } = $props();

	const tenantData = $derived(data.tenant);
	const badge = $derived(tenantStatus(tenantData.status));

	const tabs = $derived([
		{ href: '/settings/tenant/profile', label: $_('pages.tenant.tabs.profile') },
		{ href: '/settings/tenant/statutory', label: $_('pages.tenant.tabs.statutory') },
		{ href: '/settings/tenant/contact', label: $_('pages.tenant.tabs.contact') },
		...(session.can(P.companySettingsRead)
			? [{ href: '/settings/tenant/rules', label: $_('pages.tenant.tabs.rules') }]
			: []),
		{ href: '/settings/tenant/security', label: $_('pages.tenant.tabs.security') },
		{ href: '/settings/tenant/preferences', label: $_('pages.tenant.tabs.preferences') },
		{ href: '/settings/tenant/activity', label: $_('pages.tenant.tabs.activity') }
	]);

	const activeTab = $derived(tabs.find((t) => page.url.pathname.startsWith(t.href)));
	const crumbs = $derived([
		{ label: $_('pages.crumbs.settings') },
		{ label: $_('nav.items.tenantSettings') },
		...(activeTab ? [{ label: activeTab.label }] : [])
	]);
</script>

<svelte:head>
	<title>Tenant Settings · LeadKart</title>
</svelte:head>

<PageHeader
	title={tenantDisplayName(tenantData)}
	description={$_('pages.tenant.description')}
	{crumbs}
>
	{#snippet meta()}
		<Badge variant={badge.variant}>{badge.label}</Badge>
	{/snippet}
</PageHeader>

<SettingsFrame items={tabs} label={$_('pages.tenant.sections')}>
	{@render children()}
</SettingsFrame>
