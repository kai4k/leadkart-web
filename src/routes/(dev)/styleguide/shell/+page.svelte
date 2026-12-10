<script lang="ts">
	/**
	 * The shell fixture: the real Dock on the real `desk` layer, with fake screens, where the dock's one-shape
	 * rule and the placement of the screen are exercised in both positions without a session. The product's
	 * AppShell mounts the same parts.
	 *
	 *   ?app=<key>             the current app (its fake screen: Home is short, the rest are long)
	 *   ?apps=few|six|all      who is looking: 2 apps (a new member), 6 (the default), or every app
	 *   ?counts=1              Orders 7 and Leads 3 (urgent)
	 *   ?new=0                 a viewer who may create nothing (no New in the tab bar)
	 *   ?bar=1                 the real top bar above the screen (on a phone: title, search and bell)
	 *   ?inbox=ready|more|empty|pending|error   the inbox body (`InboxPanel`) in that state, on sample notices
	 *   ?frame=footer          the screen's rows are an AppFrame instead: a long list, a record open in a DetailPane
	 *                          (its footer) and the frame's own `footer` row (below the floor the pane sticks)
	 *
	 * A click on a dock item is a real client-side navigation to `?app=<key>`. On a phone (`phone`, src/app.css)
	 * the dock gives way to the tab bar, and ticking a row swaps the bulk bar in for it.
	 */
	import { QueryClientProvider } from '@tanstack/svelte-query';
	import { InboxPanel } from '#lib/features/notifications/index.ts';
	import { inboxSampleGroups } from './inbox-sample.ts';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import { renderQueryClient } from '#lib/api/query-client.ts';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import type { ResolvedPathname } from '$app/types';
	import { Button } from '#lib/components/ui/index.ts';
	import { Checkbox } from '#lib/components/ui/checkbox/index.ts';
	import { Input } from '#lib/components/ui/input/index.ts';
	import { BulkActionBar, ListRow } from '#lib/components/data/index.ts';
	import ActionFooter from '#lib/components/form/ActionFooter.svelte';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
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
	// what AppShell gives the dock, the tab bar and the top bar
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
		companies: [],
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
	const frame = $derived(params.get('frame') === 'footer');
	// Home is a short screen; every other app has a long one that scrolls
	const rows = $derived(current === 'home' ? 3 : 60);

	// the inbox body on sample notices: `ready` (two unread), `more` (older pages wait), and the states without rows
	const INBOX_PHASES = {
		ready: 'ready',
		more: 'ready',
		empty: 'empty',
		pending: 'pending',
		error: 'error'
	} as const;
	const inbox = $derived.by(() => {
		const key = params.get('inbox');
		return key && Object.hasOwn(INBOX_PHASES, key) ? (key as keyof typeof INBOX_PHASES) : null;
	});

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
			<Topbar />
		</QueryClientProvider>
	{/if}
{/snippet}

<div data-shell="desk">
	{@render topbar()}
	<!-- the screen scrolls inside the desk; a scroll region must be reachable by keyboard -->
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<main data-shell="screen" data-screen={current} tabindex="0" aria-label={label}>
		{#if frame}
			<!-- the frame first, as a page's sheet under a short head is: its sticky pane's room is the binding one -->
			<h1 class="sr-only">{label}</h1>
		{:else}
			<!-- the first control sits flush at the screen's top, start and end edges: the ring there must not be clipped -->
			<Input aria-label="Typing test" class="w-full" />
			<h1 class="my-4 text-xl font-semibold">{label}</h1>
			{#if inbox}
				<!-- on glass, as the bell shows it, at the overlay's size -->
				<div
					data-fixture="inbox"
					class="material-glass my-2 flex max-h-(--inbox-block) w-full max-w-(--inbox-inline) flex-col rounded-xl p-2"
				>
					<InboxPanel
						groups={INBOX_PHASES[inbox] === 'ready' ? inboxSampleGroups() : []}
						phase={INBOX_PHASES[inbox]}
						error={inbox === 'error' ? 'The server is busy. Try again in a moment.' : null}
						unread={INBOX_PHASES[inbox] === 'ready' ? 2 : 0}
						hasMore={inbox === 'more'}
						onOpen={() => {}}
						onDismiss={() => {}}
						onMarkAllRead={() => {}}
						onMore={() => {}}
						onRetry={() => {}}
					/>
				</div>
			{/if}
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
		{/if}
		{#if frame}
			<!-- a block, as a page's container is, so the frame takes its natural height in the screen's column -->
			<div>
				<AppFrame detailOpen>
					{#snippet list()}
						{#each { length: 30 } as _row, i (i)}
							<ListRow href="/styleguide/shell?frame=footer&row={i + 1}">
								{#snippet title()}Order {1042 - i}{/snippet}
								{#snippet sub()}Sharma Medical Hall{/snippet}
							</ListRow>
						{/each}
					{/snippet}
					{#snippet detail()}
						<DetailPane testId="frame-detail">
							{#snippet title()}Order 1042{/snippet}
							<p>Twelve lines, packed and waiting for the van.</p>
							{#snippet footer()}
								<Button variant="secondary">Hold</Button>
								<Button>Dispatch</Button>
							{/snippet}
						</DetailPane>
					{/snippet}
					{#snippet footer()}
						<ActionFooter align="between">
							<Button variant="secondary">Cancel order</Button>
							<Button>Dispatch all</Button>
						</ActionFooter>
					{/snippet}
				</AppFrame>
			</div>
		{:else}
			<ul class="stack stack-tight">
				{#each { length: rows } as _row, i (i)}
					<li class="material-clay-sm rounded-lg px-4 py-3 text-sm">{label} row {i + 1}</li>
				{/each}
			</ul>
		{/if}
		<!-- the last control of the screen: focusing it at the end of the scroll must leave it uncovered -->
		<Button variant="secondary" class="mt-4 w-full" data-testid="last-control">Last control</Button>
	</main>
	<!-- no session on a dev page: the fixture names its own landing pages -->
	<Dock {apps} {current} {counts} caps={null} inTenantContext={false} href={hrefOf} />
	<TabBar {apps} {current} caps={fixtureCaps} inTenantContext={false} href={hrefOf} />
</div>
