<script lang="ts">
	/**
	 * HomeScreen: Home, per role. Which Home the caller gets is a layout choice (`homeVariantOf`: the four Homes of
	 * the design, or the staff Home); every card is still gated by `can` AND by what Go sent (a card Go left out is not
	 * drawn, and nothing is shown locked). The page's one `<h1>` is the greeting; the date and company sit under it.
	 *
	 * Time is read after the page is on screen (the server cannot know the viewer's zone), so the first paint says
	 * "Hello" and the greeting of the hour replaces it a moment later; nothing else on the page depends on the clock.
	 */
	import { onMount } from 'svelte';
	import { _ } from 'svelte-i18n';
	import WidgetGrid from '#lib/components/data/WidgetGrid.svelte';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { EmptyState } from '#lib/components/ui/index.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { LayoutDashboard } from '#lib/icons/index.ts';
	import PageContainer from '#lib/layouts/PageContainer.svelte';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import { emailFirstName } from '#lib/utils/person-name.ts';
	import { appLinksOf, provideAppLinks } from '../app-links.ts';
	import { homeSummaryQuery } from '../queries.ts';
	import type { HomeKind, HomeSummary } from '../schemas.ts';
	import { homeVariantOf, visibleSlots, type WidgetSlot } from '../home-layout.ts';
	import { dayPeriodOf, hasWorld, type HomeView } from '../view-models.ts';
	import { WIDGET_COMPONENTS } from '../widget-registry.ts';
	import CampusCard from './CampusCard.svelte';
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
	const today = $derived(
		now
			? new Intl.DateTimeFormat('en-IN', {
					weekday: 'long',
					day: 'numeric',
					month: 'long',
					year: 'numeric'
				}).format(now)
			: ''
	);

	/** The world cards (the campus, the route) are the "world" view; the rest are the widgets. */
	const WORLD: ReadonlySet<string> = new Set(['campus', 'route']);

	function slotsOf(summary: HomeSummary): WidgetSlot[] {
		const slots = visibleSlots(
			summary.kind,
			summary.widgets,
			session.capabilities,
			session.inTenantContext
		);
		if (view === 'world') return slots;
		// without a world beside it, Today is one row tall like the others
		return slots.filter((s) => !WORLD.has(s.key)).map(({ tall: _tall, ...rest }) => rest);
	}
</script>

<PageContainer>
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
					<EmptyState
						icon={LayoutDashboard}
						title={$_('home.empty.title')}
						description={$_('home.empty.description')}
					/>
				{:else}
					<WidgetGrid>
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
								{#if Card}<Card {slot} data={summary.widgets[slot.key]} />{/if}
							{/if}
						{/each}
					</WidgetGrid>
				{/if}
			{/snippet}
		</QueryState>
	{/if}
</PageContainer>
