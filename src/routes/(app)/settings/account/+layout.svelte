<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import SettingsFrame from '#lib/layouts/SettingsFrame.svelte';
	import { Skeleton } from '#lib/components/ui/index.ts';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { myProfileQuery } from '#lib/features/auth/queries.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { displayName } from '#lib/features/auth/view-models.ts';

	/**
	 * Account settings: the sections (profile, security, sessions, notifications) on the settings frame, like the company's
	 * (`/settings/tenant`). TanStack Query handles the profile's fetch lifecycle: no manual load() call needed.
	 */

	let { children } = $props();

	const membershipId = $derived(session.principal?.membershipId ?? '');
	const profileQuery = myProfileQuery(() => membershipId);
	const profileData = $derived(profileQuery.data ?? null);

	const tabs = $derived([
		{ href: resolve('/(app)/settings/account/profile'), label: $_('pages.account.tabs.profile') },
		{
			href: resolve('/(app)/settings/account/security'),
			label: $_('pages.account.tabs.security')
		},
		{
			href: resolve('/(app)/settings/account/sessions'),
			label: $_('pages.account.tabs.sessions')
		},
		{
			href: resolve('/(app)/settings/account/notifications'),
			label: $_('pages.account.tabs.notifications')
		}
	]);
	const crumbs = $derived([
		{ label: $_('pages.crumbs.settings') },
		{ href: resolve('/(app)/settings/account'), label: $_('nav.items.account') }
	]);
</script>

<svelte:head>
	<title>Account · LeadKart</title>
</svelte:head>

<SettingsFrame
	items={tabs}
	label={$_('pages.account.sections')}
	title={profileData ? displayName(profileData) : $_('pages.account.title')}
	description={profileData?.email}
	{crumbs}
>
	{#if page.error}
		<!-- a section's error page (its load refused: a rate limit, a 404) says why itself, from the first byte: the
		     profile read's skeleton must never stand in front of it -->
		{@render children()}
	{:else}
		<QueryState query={profileQuery} noun="account settings">
			{#snippet skeleton()}
				<Skeleton class="h-6 w-1/2" />
				<Skeleton class="h-4 w-1/3" />
				<Skeleton class="h-32 w-full rounded-md" />
			{/snippet}
			{@render children()}
		</QueryState>
	{/if}
</SettingsFrame>
