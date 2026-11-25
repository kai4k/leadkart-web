<script lang="ts">
	/**
	 * The shell fixture: the real Dock on the real `desk` layer, with fake screens. AppShell mounts the dock
	 * for the product (Task 18); until then this is where its one-shape rule is exercised, in both positions.
	 *
	 *   ?app=<key>             the current app (its fake screen: Home is short, the rest are long)
	 *   ?apps=few|six|all      who is looking: 2 apps (a new member), 6 (the default), or all 8
	 *   ?counts=1              Orders 7 and Leads 3 (urgent)
	 *   ?new=0                 a viewer who may create nothing (no New in the tab bar)
	 *   ?bar=1                 the real top bar above the screen (on a phone: title, search and bell)
	 *
	 * A click on a dock item is a real client-side navigation to `?app=<key>`. On a phone (`phone`, src/app.css)
	 * the dock gives way to the tab bar, and ticking a row swaps the bulk bar in for it.
	 */
	import { QueryClientProvider } from '@tanstack/svelte-query';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import { renderQueryClient } from '#lib/api/query-client.ts';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import type { ResolvedPathname } from '$app/types';
	import { Button, Sidebar } from '#lib/components/ui/index.ts';
	import { Checkbox } from '#lib/components/ui/checkbox/index.ts';
	import { Input } from '#lib/components/ui/input/index.ts';
	import { BulkActionBar } from '#lib/components/data/index.ts';
	import { APPS, type AppKey } from '#lib/config/nav.ts';
	import type { Capabilities } from '#lib/features/auth/capabilities.ts';
	import { createBulkSelection } from '#lib/hooks/index.ts';
	import Dock from '#lib/layouts/Dock.svelte';
	import TabBar from '#lib/layouts/TabBar.svelte';
	import Topbar from '#lib/layouts/Topbar.svelte';
	import {
		createShellBottomSlot,
		setShellBottomSlot
	} from '#lib/layouts/shell-bottom-slot.svelte.ts';
	import { createShellContext, setShellContext } from '#lib/layouts/shell-context.svelte.ts';

	// the top bar's search palette reads through a query client (the (app) layout's own helper)
	const client = renderQueryClient();
	// what AppShell gives the dock, the tab bar and the top bar (Task 18 mounts them there)
	setShellContext(createShellContext());
	setShellBottomSlot(createShellBottomSlot());
	// a viewer who may create one thing (New role), so the tab bar has its centre New
	const CAN_CREATE: Capabilities = {
		person_id: 'fixture',
		membership_id: 'fixture',
		tenant_id: 'fixture',
		tenant_slug: 'fixture',
		is_platform: true,
		is_super_user: false,
		permissions: [],
		effective_permissions: ['platform.roles.manage'],
		roles: [],
		rank: 1,
		tier: 'owner',
		must_change_password: false,
		password_policy: {
			min_length: 8,
			max_length: 1024,
			requires_uppercase: true,
			requires_lowercase: true,
			requires_digit: true,
			requires_symbol: true
		}
	};
	// three rows to tick: the bulk bar takes the tab bar's place on a phone
	const ROWS = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
	const selection = createBulkSelection<{ id: string }>();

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
	const fixtureCaps = $derived(params.get('new') === '0' ? null : CAN_CREATE);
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

{#snippet topbar()}
	{#if params.get('bar') === '1'}
		<QueryClientProvider {client}>
			<Sidebar.Provider>
				<Topbar />
			</Sidebar.Provider>
		</QueryClientProvider>
	{/if}
{/snippet}

<div data-shell="desk">
	{@render topbar()}
	<!-- the screen scrolls inside the desk; a scroll region must be reachable by keyboard -->
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<main
		data-shell="screen"
		data-screen={current}
		tabindex="0"
		aria-label={label}
		style={params.get('bar') === '1' ? 'padding-block-start: var(--shell-page-pad-top)' : undefined}
	>
		<!-- the first control sits flush at the screen's top, start and end edges: the ring there must not be clipped -->
		<Input aria-label="Typing test" class="w-full" />
		<h1 class="my-4 text-xl font-semibold">{label}</h1>
		<div class="my-2 flex gap-4">
			{#each ROWS as row (row.id)}
				<Checkbox
					aria-label="Select row {row.id.toUpperCase()}"
					checked={selection.isSelected(row.id)}
					onCheckedChange={() => selection.toggle(row.id)}
				/>
			{/each}
		</div>
		<BulkActionBar
			{selection}
			actions={[{ id: 'archive', label: 'Archive', onClick: () => selection.clear() }]}
		/>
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
	<TabBar {apps} {current} caps={fixtureCaps} inTenantContext={false} href={hrefOf} />
</div>
