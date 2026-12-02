<script lang="ts">
	/**
	 * PlatformHome: Home for LeadKart staff (the operator tier). There is no campus: their world is the companies
	 * LeadKart serves, so Home is the company and people counts (`GET /v1/platform/stats`, refreshed every minute) as
	 * KPI tiles on the widget grid. The tiles show only for a caller who may read them (`platform.tenants.view`); anyone
	 * else gets the empty Home. Loaded on its own (`HomeScreen` imports it lazily): the staff Home reads the operator
	 * feature's stats, and no other Home pays for that app.
	 */
	import { _ } from 'svelte-i18n';
	import WidgetGrid from '#lib/components/data/WidgetGrid.svelte';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { StatCard, type StatCardAccent } from '#lib/components/ui/index.ts';
	import { Activity, Ban, Building2, UserCheck, Users } from '#lib/icons/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { platformStatsQuery } from '#lib/features/operator/index.ts';
	import HomeEmpty from './HomeEmpty.svelte';

	const canView = $derived(session.can(P.platformTenantsView));
	const query = platformStatsQuery(() => canView);
	type Stats = NonNullable<(typeof query)['data']>;

	type Tile = {
		key: string;
		label: string;
		hint: string;
		icon: typeof Building2;
		accent: StatCardAccent;
		value: (s: Stats) => number;
	};
	// only a count of something at risk takes a status colour: suspended companies need an operator
	const TILES: readonly Tile[] = [
		{
			key: 'companies',
			label: 'home.platform.companies.label',
			hint: 'home.platform.companies.hint',
			icon: Building2,
			accent: 'primary',
			value: (s) => s.tenants_total
		},
		{
			key: 'active',
			label: 'home.platform.active.label',
			hint: 'home.platform.active.hint',
			icon: Activity,
			accent: 'primary',
			value: (s) => s.tenants_active
		},
		{
			key: 'suspended',
			label: 'home.platform.suspended.label',
			hint: 'home.platform.suspended.hint',
			icon: Ban,
			accent: 'warning',
			value: (s) => s.tenants_suspended
		},
		{
			key: 'people',
			label: 'home.platform.people.label',
			hint: 'home.platform.people.hint',
			icon: Users,
			accent: 'primary',
			value: (s) => s.persons_total
		},
		{
			key: 'members',
			label: 'home.platform.members.label',
			hint: 'home.platform.members.hint',
			icon: UserCheck,
			accent: 'primary',
			value: (s) => s.memberships_active
		}
	];
	const TILE_SPAN = '@min-[760px]/widgets:col-span-3 @min-[1100px]/widgets:col-span-4';
</script>

{#if canView}
	<QueryState {query} noun={$_('home.platform.noun')}>
		{#snippet children(stats)}
			<WidgetGrid>
				{#each TILES as tile (tile.key)}
					<StatCard
						class={TILE_SPAN}
						label={$_(tile.label)}
						hint={$_(tile.hint)}
						timeframe={$_('home.platform.timeframe')}
						value={tile.value(stats)}
						icon={tile.icon}
						accent={tile.accent}
					/>
				{/each}
			</WidgetGrid>
		{/snippet}
	</QueryState>
{:else}
	<HomeEmpty />
{/if}
