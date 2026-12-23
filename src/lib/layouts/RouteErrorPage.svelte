<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import PageHeader from './PageHeader.svelte';
	import RouteError, { routeErrorTitleKey } from '#lib/components/feedback/RouteError.svelte';

	/** The error boundary of a signed-in route group: keeps the user inside the AppShell. */
	const status = $derived(page.status);
</script>

<svelte:head>
	<title>{status} · LeadKart</title>
</svelte:head>

<div class="stack stack-relaxed">
	<PageHeader title={$_(routeErrorTitleKey(status))} crumbs={[]} />
	<RouteError
		{status}
		error={page.error}
		homeHref={resolve('home')}
		homeLabel={$_('errors.route.backToHome')}
		signInHref={status === 401 ? resolve('signin') : undefined}
	/>
</div>
