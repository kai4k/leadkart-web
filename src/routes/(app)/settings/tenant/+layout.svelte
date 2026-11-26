<script lang="ts">
	import { _ } from 'svelte-i18n';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import NestedPageHeaders from '#lib/layouts/NestedPageHeaders.svelte';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { page } from '$app/state';
	import { Badge } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { tenantDisplayName, tenantStatus } from '#lib/features/tenant/view-models.ts';
	import type { LayoutData } from './$types';

	/**
	 * Company settings: one working sheet. The sections are the frame's nav (a vertical list on a wide desk,
	 * a segmented row or a menu when narrower); the open section is its pane, which scrolls inside itself.
	 * Each section is a sub-route that renders into {@render children()}: a deep link per section, and
	 * WAI-ARIA's `<nav>` of links rather than the tabs pattern, since the items are routes.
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

<div data-app-fit>
	<AppFrame>
		{#snippet nav()}
			<SectionNav items={tabs} label={$_('pages.tenant.sections')} />
		{/snippet}
		{#snippet list()}
			<div class="p-4 @min-[760px]/app-frame:p-6">
				<NestedPageHeaders>
					{@render children()}
				</NestedPageHeaders>
			</div>
		{/snippet}
	</AppFrame>
</div>
