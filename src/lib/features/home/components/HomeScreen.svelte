<script lang="ts">
	/**
	 * HomeScreen: Home, per role. Which Home the caller gets is a layout choice (`homeVariantOf`: the four Homes of
	 * the design, or the staff Home); the cards are what Go sent (Go gates each one, a card Go left out is not drawn,
	 * and nothing is shown locked). The page's one `<h1>` is the greeting; the date and company sit under it. Home is
	 * everyone's landing page: no widget (Go answers 200 with `widgets: {}`) is the quiet empty Home, never an access alert.
	 *
	 * Time is read after the page is on screen (the server cannot know the viewer's zone), so the first paint says
	 * "Hello" and the greeting of the hour replaces it a moment later; nothing else on the page depends on the clock.
	 */
	import { onMount } from 'svelte';
	import { _ } from 'svelte-i18n';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { session } from '#lib/features/auth/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import { formatLongDate } from '#lib/utils/format.ts';
	import { emailFirstName } from '#lib/utils/person-name.ts';
	import { appLinksOf, provideAppLinks } from '../app-links.ts';
	import { homeSummaryQuery } from '../queries.ts';
	import type { HomeKind } from '../schemas.ts';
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
	import HomeViewSwitch from './HomeViewSwitch.svelte';

	const variant = $derived(homeVariantOf(session.capabilities));
	const kind = $derived<HomeKind | null>(variant === 'platform' ? null : variant);
	const query = homeSummaryQuery(() => kind);

	provideAppLinks(() => appLinksOf(session.capabilities, session.inTenantContext));

	let view = $state<HomeView>('world');
	let now = $state<Date | null>(null);
	onMount(() => {
		now = new Date();
	});

	const name = $derived(
		session.capabilities?.first_name?.trim() ||
			emailFirstName(session.principal?.email) ||
			$_('home.greeting.there')
	);
	const title = $derived(
		now
			? $_('home.greeting.byTime', { values: { period: dayPeriodOf(now.getHours()), name } })
			: $_('home.greeting.hello', { values: { name } })
	);
	const today = $derived(now ? formatLongDate(now) : '');
</script>

<!-- the date and company stand beside the greeting, not under it: the dashboard's first screen keeps that line -->
<PageHeader {title} titleTestId="home-title">
	{#snippet meta()}
		{@const line = [today, query.data?.company_name].filter(Boolean).join(' · ')}
		{#if line}<span class="text-muted-foreground text-sm">{line}</span>{/if}
	{/snippet}
	{#snippet actions()}
		{#if kind && hasWorld(kind)}<HomeViewSwitch bind:value={view} />{/if}
	{/snippet}
</PageHeader>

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
				webCardsFor(session.capabilities)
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
							{#if Card}<Card {slot} data={cardData(summary.widgets, slot.key)} />{/if}
						{/if}
					{/snippet}
				</HomeLanes>
			{/if}
		{/snippet}
	</QueryState>
{/if}
