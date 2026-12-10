<script lang="ts">
	import {
		attributionName,
		createDirectoryPicker,
		memberNamesQuery
	} from '#lib/features/users/index.ts';
	import type { DayRange } from '#lib/utils/day-range.ts';
	import { activityParams } from '../first-screen';
	import { tenantActivityList } from '../queries';
	import ActivityFilters from './ActivityFilters.svelte';
	import ActivityTimeline from './ActivityTimeline.svelte';

	/**
	 * ActivityFeed: a company's audit feed with the "who did it" and date filters (Go: `GET /tenants/{id}/audit/events`,
	 * `actor`, `from`, `to`). ONE feed for the operator inside a company and for the company's own administrators.
	 */
	let { tenantId }: { tenantId: string } = $props();

	let actor = $state('');
	let range = $state<DayRange>({ start: '', end: '' });

	// everyone, leavers included: a member who left still has a trail (Go's `actor` filter). A typeahead over Go's
	// directory search (RW3-M4): nothing is read until a name is typed, and never the whole company.
	const picker = createDirectoryPicker(() => ({ status: 'all' }));
	// the chosen actor named from the per-id names cache, whether or not the last search still lists them
	const chosen = memberNamesQuery(() => (actor ? [actor] : []));
	const actorLabel = $derived(
		chosen.data?.has(actor) ? attributionName(chosen.data, actor) : undefined
	);
	const activity = tenantActivityList(
		() => tenantId,
		() => activityParams(actor, range)
	);
</script>

<div class="stack">
	<ActivityFilters
		{picker}
		{actor}
		{actorLabel}
		{range}
		onActorChange={(v) => (actor = v)}
		onRangeChange={(v) => (range = v)}
	/>
	<ActivityTimeline list={activity} />
</div>
