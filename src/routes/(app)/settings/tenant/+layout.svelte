<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { resolve } from '$app/paths';
	import SettingsFrame from '#lib/layouts/SettingsFrame.svelte';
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
		{ href: resolve('/(app)/settings/tenant/profile'), label: $_('pages.tenant.tabs.profile') },
		{
			href: resolve('/(app)/settings/tenant/statutory'),
			label: $_('pages.tenant.tabs.statutory')
		},
		{ href: resolve('/(app)/settings/tenant/contact'), label: $_('pages.tenant.tabs.contact') },
		...(session.can(P.companySettingsRead)
			? [{ href: resolve('/(app)/settings/tenant/rules'), label: $_('pages.tenant.tabs.rules') }]
			: []),
		...(session.can(P.companySettingsRead)
			? [
					{
						href: resolve('/(app)/settings/tenant/bank-accounts'),
						label: $_('pages.tenant.tabs.bankAccounts')
					}
				]
			: []),
		{ href: resolve('/(app)/settings/tenant/security'), label: $_('pages.tenant.tabs.security') },
		{
			href: resolve('/(app)/settings/tenant/preferences'),
			label: $_('pages.tenant.tabs.preferences')
		},
		{ href: resolve('/(app)/settings/tenant/activity'), label: $_('pages.tenant.tabs.activity') }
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
	{@render children()}
</SettingsFrame>
