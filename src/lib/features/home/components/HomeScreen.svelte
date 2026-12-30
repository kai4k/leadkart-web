<script lang="ts">
	/**
	 * HomeScreen: Home, per role. Which Home the caller gets is a layout choice (`homeVariantOf`: the four Homes of
	 * the design, or the staff Home); the cards are what Go sent (Go gates each one, a card Go left out is not drawn,
	 * and nothing is shown locked). The page's one `<h1>` is the greeting; the date and company sit under it. Home is
	 * everyone's landing page: no widget (Go answers 200 with `widgets: {}`) is the quiet empty Home, never an access alert.
	 *
	 * The server renders the greeting and the date from Go's `as_of` in India's zone (the business day; the
	 * hydration replays the same answer), so the header holds its place; once the page is on screen this device's
	 * clock takes over the greeting. With no summary (the staff Home) the first paint says "Hello".
	 */
	import { onMount } from 'svelte';
	import { _ } from 'svelte-i18n';
	import { page } from '$app/state';
	import { offers } from '#lib/api/impersonation-offered-actions.ts';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { Button } from '#lib/components/ui/index.ts';
	import { session } from '#lib/features/auth/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import { businessHour } from '#lib/utils/business-zone.ts';
	import { formatLongDate } from '#lib/utils/format.ts';
	import { emailFirstName } from '#lib/utils/person-name.ts';
	import { appLinksOf, provideAppLinks } from '../app-links.ts';
	import { drillLink, provideDrill } from '../home-drill-links.ts';
	import { readHomePeriod } from '../home-date-period.ts';
	import { homeSummaryQuery } from '../queries.ts';
	import type { HomeKind, HomeSummary } from '../schemas.ts';
	import {
		boardCards,
		cardData,
		hasWorld,
		homeVariantOf,
		visibleBoard,
		webCardsFor
	} from '../home-layout.ts';
	import { loadPlatformHome } from '../platform-home.ts';
	import { dayPeriodOf, type HomeView } from '../view-models.ts';
	import { WIDGET_COMPONENTS } from '../widget-registry.ts';
	import CampusCard from './CampusCard.svelte';
	import HomeEmpty from './HomeEmpty.svelte';
	import HomeLanes from './HomeLanes.svelte';
	import HomePeriodSwitch from './HomePeriodSwitch.svelte';
	import HomeViewSwitch from './HomeViewSwitch.svelte';

	const variant = $derived(homeVariantOf(session.capabilities));
	const kind = $derived<HomeKind | null>(variant === 'platform' ? null : variant);
	const period = $derived(readHomePeriod(page.url));
	const query = homeSummaryQuery(
		() => kind,
		() => period
	);

	provideAppLinks(() => appLinksOf(session.capabilities, session.inTenantContext));
	provideDrill((drill) => drillLink(drill, session.capabilities, session.inTenantContext));

	let view = $state<HomeView>('world');
	let customizing = $state(false);
	const mayCustomize = $derived(
		Boolean(query.data?.layout) &&
			offers(session.capabilities, 'PUT /v1/home/layouts') &&
			offers(session.capabilities, 'POST /v1/home/layout-resets')
	);
	let now = $state<Date | null>(null);
	onMount(() => {
		now = new Date();
	});

	const name = $derived(
		session.capabilities?.first_name?.trim() ||
			emailFirstName(session.principal?.email) ||
			$_('home.greeting.there')
	);
	const asOf = $derived(query.data ? new Date(query.data.as_of) : null);
	const hour = $derived(now ? now.getHours() : asOf ? businessHour(asOf) : null);
	const title = $derived(
		hour === null
			? $_('home.greeting.hello', { values: { name } })
			: $_('home.greeting.byTime', { values: { period: dayPeriodOf(hour), name } })
	);
	const at = $derived(now ?? asOf);
	const today = $derived(at ? formatLongDate(at) : '');
</script>

<!-- the date and company stand beside the greeting, not under it: the dashboard's first screen keeps that line -->
<PageHeader {title} titleTestId="home-title">
	{#snippet meta()}
		{@const line = [today, query.data?.company_name].filter(Boolean).join(' · ')}
		{#if line}<span class="text-muted-foreground text-sm">{line}</span>{/if}
	{/snippet}
	{#snippet actions()}
		{#if mayCustomize}
			<Button variant="secondary" size="sm" onclick={() => (customizing = true)}>
				{$_('home.customize.open')}
			</Button>
		{/if}
		{#if kind}<HomePeriodSwitch />{/if}
		{#if kind && hasWorld(kind)}<HomeViewSwitch bind:value={view} />{/if}
	{/snippet}
</PageHeader>

<!-- the layout is the member's: Go sends none while impersonating, and then nothing is offered -->
<LazyComponent
	load={() => import('./CustomizeHomeSheet.svelte')}
	when={customizing && mayCustomize}
	onerror={() => (customizing = false)}
	props={{
		summary: query.data as HomeSummary,
		webCards: webCardsFor(session.capabilities),
		open: customizing,
		onOpenChange: (open: boolean) => (customizing = open)
	}}
/>

{#if variant === 'platform'}
	<!-- the staff Home is its own chunk: it reads the operator feature, which no other Home loads -->
	{#await loadPlatformHome() then { default: PlatformHome }}
		<PlatformHome />
	{/await}
{:else}
	<QueryState {query} noun={$_('home.noun')}>
		{#snippet children(summary)}
			{@const board = visibleBoard(
				summary.kind,
				summary.widgets,
				view === 'world',
				webCardsFor(session.capabilities),
				summary.layout
			)}
			{#if boardCards(board).length === 0}
				<HomeEmpty />
			{:else}
				<HomeLanes {board}>
					{#snippet card(slot)}
						{#if slot.key === 'campus' && summary.widgets.campus}
							<CampusCard
								{slot}
								data={summary.widgets.campus}
								kind={summary.kind}
								asOf={summary.as_of}
							/>
						{:else}
							{@const Card = WIDGET_COMPONENTS[slot.key]}
							{#if Card}
								<!-- the period of the answer on screen: the last one stays while the next is read -->
								<Card
									{slot}
									data={cardData(summary.widgets, slot.key)}
									period={summary.period?.key}
								/>
							{/if}
						{/if}
					{/snippet}
				</HomeLanes>
			{/if}
		{/snippet}
	</QueryState>
{/if}
