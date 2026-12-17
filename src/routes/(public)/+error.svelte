<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import RouteError, { routeErrorTitleKey } from '#lib/components/feedback/RouteError.svelte';

	// The public frame supplies <main>; this page owns the <h1>.
	const status = $derived(page.status);
</script>

<svelte:head>
	<title>{status} · LeadKart</title>
</svelte:head>

<div class="stack stack-relaxed m-auto w-full max-w-xl">
	<h1 class="text-foreground text-xl font-semibold">{$_(routeErrorTitleKey(status))}</h1>
	<RouteError
		{status}
		error={page.error}
		homeHref={resolve('/')}
		homeLabel={$_('errors.route.backToHome')}
	/>
</div>
