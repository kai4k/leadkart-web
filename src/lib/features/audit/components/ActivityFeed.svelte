<script lang="ts">
	import { memberFilterOptions, usersListQuery } from '#lib/features/users/index.ts';
	import { dayRangeInstants, type DayRange } from '#lib/utils/day-range.ts';
	import { tenantActivityQuery } from '../queries';
	import ActivityFilters from './ActivityFilters.svelte';
	import ActivityTimeline from './ActivityTimeline.svelte';

	/**
	 * ActivityFeed: a company's audit feed with the "who did it" and date filters (Go: `GET /tenants/{id}/audit/events`,
	 * `actor`, `from`, `to`). ONE feed for the operator inside a company and for the company's own administrators.
	 */
	let { tenantId }: { tenantId: string } = $props();

	let actor = $state('');
	let range = $state<DayRange>({ start: '', end: '' });

	// everyone, leavers included: a member who left still has a trail (Go's `actor` filter)
	const rosterQuery = usersListQuery(
		() => true,
		() => 'all'
	);
	const actors = $derived(memberFilterOptions(rosterQuery.data ?? []));
	const activityQuery = tenantActivityQuery(
		() => tenantId,
		() => ({ actor: actor || undefined, ...dayRangeInstants(range) })
	);
</script>

<div class="stack">
	<ActivityFilters
		{actors}
		{actor}
		{range}
		onActorChange={(v) => (actor = v)}
		onRangeChange={(v) => (range = v)}
	/>
	<ActivityTimeline query={activityQuery} />
</div>
