<script lang="ts">
	/**
	 * The shell fixture: the real Dock on the real `desk` layer, with fake screens. AppShell mounts the dock
	 * for the product (Task 18); until then this is where its one-shape rule is exercised, in both positions.
	 *
	 *   ?app=<key>             the current app (its fake screen: Home is short, the rest are long)
	 *   ?apps=few|six|all      who is looking: 2 apps (a new member), 6 (the default), or all 8
	 *   ?counts=1              Orders 7 and Leads 3 (urgent)
	 *
	 * A click on a dock item is a real client-side navigation to `?app=<key>`.
	 */
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import type { ResolvedPathname } from '$app/types';
	import { Button } from '#lib/components/ui/index.ts';
	import { Input } from '#lib/components/ui/input/index.ts';
	import { APPS, type AppKey } from '#lib/config/nav.ts';
	import Dock from '#lib/layouts/Dock.svelte';

	const GROUPS: Record<string, readonly AppKey[]> = {
		few: ['home', 'settings'],
		six: ['home', 'leads', 'orders', 'stock', 'team', 'settings']
	};

	const params = $derived(page.url.searchParams);
	const apps = $derived(
		(() => {
			const group = GROUPS[params.get('apps') ?? 'six'];
			return group ? APPS.filter((a) => group.includes(a.key)) : APPS;
		})()
	);
	const requested = $derived(params.get('app'));
	const current = $derived(APPS.find((a) => a.key === requested)?.key ?? 'home');
	const label = $derived(APPS.find((a) => a.key === current)?.label ?? '');
	const counts = $derived(
		params.get('counts') === '1'
			? { orders: { n: 7, urgent: false }, leads: { n: 3, urgent: true } }
			: {}
	);
	// Home is a short screen; every other app has a long one that scrolls
	const rows = $derived(current === 'home' ? 3 : 60);

	/** the same fixture, another app: keeps the other query parameters */
	function hrefOf(app: { key: AppKey }): ResolvedPathname {
		const next = new SvelteURLSearchParams(params.toString());
		next.set('app', app.key);
		// a fixture-only query on the fixture's own route: not a route id, so the type is asserted
		return `${resolve('/(dev)/styleguide/shell')}?${next}` as ResolvedPathname;
	}
</script>

<svelte:head>
	<title>Shell fixture · LeadKart</title>
	<meta name="robots" content="noindex,nofollow" />
</svelte:head>

<div data-shell="desk">
	<!-- the screen scrolls inside the desk; a scroll region must be reachable by keyboard -->
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<main data-shell="screen" data-screen={current} tabindex="0" aria-label={label}>
		<!-- the first control sits flush at the screen's top, start and end edges: the ring there must not be clipped -->
		<Input aria-label="Typing test" class="w-full" />
		<h1 class="my-4 text-xl font-semibold">{label}</h1>
		<ul class="stack stack-tight">
			{#each { length: rows } as _row, i (i)}
				<li class="material-clay-sm rounded-lg px-4 py-3 text-sm">{label} row {i + 1}</li>
			{/each}
		</ul>
		<!-- the last control of the screen: focusing it at the end of the scroll must leave it uncovered -->
		<Button variant="secondary" class="mt-4 w-full" data-testid="last-control">Last control</Button>
	</main>
	<!-- no session on a dev page: the fixture names its own landing pages -->
	<Dock {apps} {current} {counts} caps={null} inTenantContext={false} href={hrefOf} />
</div>
