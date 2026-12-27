<script lang="ts">
	/**
	 * The layout-pattern fixture: the real AppFrame, SectionNav, ListRow, ActionFooter, WidgetGrid and widget
	 * cards in a box of a chosen width, where the container-query step-downs are measured without a session.
	 *
	 *   ?section=frame|widgets|list|settings|sections   which pattern (default frame): the list pane
	 *                            (`?state=ready|pending|error|empty`), the settings frame (its own page header, the
	 *                            sections, the pane) and the section frame alone (the sheet, no header)
	 *   ?width=<px>              the box's own width in CSS px at the default 16 px root, written in rem (default: the
	 *                            page's); the steps follow the BOX, not the viewport
	 *   ?detail=open             one-pane mode starts with the record open (the sheet)
	 *   ?views=<n>               how many section-nav items (3 to 6; more than 4 collapse to a popover when narrow)
	 *   ?paneFooter=1            a form footer INSIDE the list pane (the stack follows the pane, not the viewport)
	 */
	import { page } from '$app/state';
	import { ListPane, ListRow, LinkedRecords } from '#lib/components/data/index.ts';
	import WidgetGrid from '#lib/components/data/WidgetGrid.svelte';
	import ActionFooter from '#lib/components/form/ActionFooter.svelte';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { Button } from '#lib/components/ui/button/index.ts';
	import * as Card from '#lib/components/ui/card/index.ts';
	import { createBulkSelection, type InfiniteListState } from '#lib/hooks/index.ts';
	import { staticList } from '../static-list';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import SectionFrame from '#lib/layouts/SectionFrame.svelte';
	import SettingsFrame from '#lib/layouts/SettingsFrame.svelte';

	const width = $derived(Number(page.url.searchParams.get('width')) || undefined);
	const section = $derived(page.url.searchParams.get('section') ?? 'frame');
	const paneFooter = $derived(page.url.searchParams.get('paneFooter') === '1');
	let detailOpen = $state(page.url.searchParams.get('detail') === 'open');

	const allViews = [
		{ href: '/styleguide/layout?view=all', label: 'All orders', count: 24 },
		{ href: '/styleguide/layout?view=open', label: 'Open', count: 7 },
		{ href: '/styleguide/layout?view=done', label: 'Done' },
		{ href: '/styleguide/layout?view=held', label: 'On hold' },
		{ href: '/styleguide/layout?view=returned', label: 'Returned' },
		{ href: '/styleguide/layout?view=cancelled', label: 'Cancelled' }
	];
	const views = $derived(allViews.slice(0, Number(page.url.searchParams.get('views')) || 3));
	const rows = [
		{
			id: 1,
			title: 'Sharma Medical Hall and Sons Distributors',
			sub: 'Order 1042',
			amount: '₹ 1,24,000.00'
		},
		{ id: 2, title: 'Gupta Pharma', sub: 'Order 1041', amount: '₹ 8,250.00' },
		{ id: 3, title: 'Verma Chemists', sub: 'Order 1040', amount: '₹ 640.00' }
	];
	const related = [
		{
			href: '/styleguide/layout?related=lead',
			label: 'Lead: Sharma Medical Hall',
			app: 'leads' as const
		},
		{ href: '/styleguide/layout?related=stock', label: 'Stock reservation', app: 'stock' as const }
	];

	type Row = (typeof rows)[number];
	const listState = $derived((page.url.searchParams.get('state') ?? 'ready') as InfiniteListState);
	// a static list in the state asked for: the pane's states without a query (nothing is fetched)
	const demoList = $derived(staticList<Row>(rows, listState));
	// `&select=1`: the pane with bulk selection (a checkbox per row, the bulk bar in its head while rows are picked)
	const selectable = $derived(page.url.searchParams.get('select') === '1');
	const demoSelection = createBulkSelection<{ id: string }>();
	const demoBulk = [
		{ id: 'dispatch', label: 'Mark dispatched', onClick: () => demoSelection.clear() }
	];
	const settingsSections = [
		{ href: '/styleguide/layout?section=settings', label: 'Profile' },
		{ href: '/styleguide/layout?section=settings&tab=security', label: 'Security' },
		{ href: '/styleguide/layout?section=settings&tab=sessions', label: 'Sessions' }
	];
</script>

<main id="main-content" class="p-4" tabindex="-1">
	<!-- the settings frame brings its own page header (the area's h1) -->
	{#if section !== 'settings'}<h1 class="sr-only">Layout patterns</h1>{/if}
	<div data-testid="box" style:inline-size={width ? `${width / 16}rem` : undefined}>
		{#if section === 'settings'}
			<SettingsFrame
				items={settingsSections}
				label="Account settings sections"
				title="Priya Nair"
				description="priya@shreelifecare.in"
				crumbs={[{ label: 'Settings' }, { label: 'Account' }]}
			>
				<p>The open section's form.</p>
			</SettingsFrame>
		{:else if section === 'sections'}
			<!-- the sheet alone, no page header of its own (the company scope tree: the banner heads that page) -->
			<div class="h-[28rem]">
				<SectionFrame>
					{#snippet nav()}
						<SectionNav items={settingsSections} label="Tenant sections" />
					{/snippet}
					<p>The open section.</p>
				</SectionFrame>
			</div>
		{:else if section === 'list'}
			<div class="h-[28rem]">
				<ListPane
					list={demoList}
					rowKey={(r) => String(r.id)}
					app="orders"
					title="Orders"
					noun="orders"
					empty={{ title: 'No orders yet', description: 'Orders you place show up here.' }}
					testId="demo-list"
					selection={selectable ? demoSelection : undefined}
					bulkActions={demoBulk}
				>
					{#snippet row(r)}
						<ListRow href="/styleguide/layout?section=list&order={r.id}">
							{#snippet title()}{r.title}{/snippet}
							{#snippet sub()}{r.sub}{/snippet}
							{#snippet amount()}{r.amount}{/snippet}
						</ListRow>
					{/snippet}
				</ListPane>
			</div>
		{:else if section === 'widgets'}
			<WidgetGrid>
				<Card.Root span={8} data-testid="wide-card">
					<Card.Header app="orders">
						<Card.Title>Open orders</Card.Title>
						{#snippet action()}<Button variant="ghost" size="sm">View all</Button>{/snippet}
					</Card.Header>
					<Card.Content>Seven open orders</Card.Content>
				</Card.Root>
				<Card.Root span={4} data-testid="narrow-card">
					<Card.Header app="leads"><Card.Title>New leads</Card.Title></Card.Header>
					<Card.Content>Three new leads</Card.Content>
				</Card.Root>
				<Card.Root span={12} data-testid="full-card">
					<Card.Header app="stock"><Card.Title>Stock</Card.Title></Card.Header>
					<Card.Content><LinkedRecords label="Related" items={related} /></Card.Content>
				</Card.Root>
			</WidgetGrid>
		{:else}
			<div class="h-[28rem]">
				<AppFrame bind:detailOpen>
					{#snippet nav()}<SectionNav items={views} label="Order views" />{/snippet}
					{#snippet list()}
						{#each rows as row (row.id)}
							<ListRow href="/styleguide/layout?order={row.id}">
								{#snippet title()}{row.title}{/snippet}
								{#snippet sub()}{row.sub}{/snippet}
								{#snippet meta()}2 h ago{/snippet}
								{#snippet amount()}{row.amount}{/snippet}
							</ListRow>
						{/each}
						<Button variant="secondary" size="sm" onclick={() => (detailOpen = true)}>
							Open order
						</Button>
						{#if paneFooter}
							<ActionFooter data-testid="pane-footer">
								<Button variant="secondary">Cancel</Button>
								<Button>Save</Button>
							</ActionFooter>
						{/if}
					{/snippet}
					{#snippet detail()}<p class="p-4">Order detail</p>{/snippet}
					{#snippet footer()}
						<ActionFooter align="between">
							<Button variant="secondary">Cancel order</Button>
							<Button>Dispatch</Button>
						</ActionFooter>
					{/snippet}
				</AppFrame>
			</div>
		{/if}
	</div>
</main>
