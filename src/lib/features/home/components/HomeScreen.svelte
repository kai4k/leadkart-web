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
	import WidgetGrid from '#lib/components/data/WidgetGrid.svelte';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { session } from '#lib/features/auth/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import { formatLongDate } from '#lib/utils/format.ts';
	import { emailFirstName } from '#lib/utils/person-name.ts';
	import { appLinksOf, provideAppLinks } from '../app-links.ts';
	import { homeSummaryQuery } from '../queries.ts';
	import type { HomeKind, HomeSummary } from '../schemas.ts';
	import {
		cardData,
		hasWorld,
		homeVariantOf,
		visibleSlots,
		WORLD_KEYS,
		type WidgetSlot
	} from '../home-layout.ts';
	import { dayPeriodOf, type HomeView } from '../view-models.ts';
	import { WIDGET_COMPONENTS } from '../widget-registry.ts';
	import CampusCard from './CampusCard.svelte';
	import HomeEmpty from './HomeEmpty.svelte';
	import HomeViewSwitch from './HomeViewSwitch.svelte';
	import PlatformHome from './PlatformHome.svelte';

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

	function slotsOf(summary: HomeSummary): WidgetSlot[] {
		const slots = visibleSlots(summary.kind, summary.widgets);
		return view === 'world' ? slots : slots.filter((s) => !WORLD_KEYS.has(s.key));
	}
</script>

<!-- the page is its header and the board, and fills the screen (theme/layouts.css `data-screen-fill`) -->
<div data-screen-fill>
	<PageHeader
		{title}
		description={[today, query.data?.company_name].filter(Boolean).join(' · ')}
		titleTestId="home-title"
	>
		{#snippet actions()}
			{#if kind && hasWorld(kind)}<HomeViewSwitch bind:value={view} />{/if}
		{/snippet}
	</PageHeader>

	{#if variant === 'platform'}
		<PlatformHome />
	{:else}
		<QueryState {query} noun={$_('home.noun')}>
			{#snippet children(summary)}
				{@const slots = slotsOf(summary)}
				{#if slots.length === 0}
					<HomeEmpty />
				{:else}
					<WidgetGrid fill>
						{#each slots as slot (slot.key)}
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
						{/each}
					</WidgetGrid>
				{/if}
			{/snippet}
		</QueryState>
	{/if}
</div>
