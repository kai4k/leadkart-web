<script lang="ts">
	import { plainTitle } from '#lib/utils/page-title.ts';
	import { tenantActivityQuery } from '#lib/features/audit/queries.ts';
	import { ActivityFilters, ActivityTimeline } from '#lib/features/audit/index.ts';
	import { usersListQuery } from '#lib/features/users/queries.ts';
	import { memberFilterOptions } from '#lib/features/users/view-models-lifecycle.ts';
	import { dayRangeInstants, type DayRange } from '#lib/utils/day-range.ts';
	import type { LayoutData } from '../$types';

	let { data }: { data: LayoutData } = $props();

	let actor = $state('');
	let range = $state<DayRange>({ start: '', end: '' });

	// everyone, leavers included: a member who left still has a trail (Go's `actor` filter)
	const rosterQuery = usersListQuery(
		() => true,
		() => 'all'
	);
	const actors = $derived(memberFilterOptions(rosterQuery.data ?? []));
	const activityQuery = tenantActivityQuery(
		() => data.tenant.id,
		() => ({ actor: actor || undefined, ...dayRangeInstants(range) })
	);
</script>

<svelte:head
	><title>Activity · {plainTitle(data.tenant.display_name)} · LeadKart</title></svelte:head
>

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
