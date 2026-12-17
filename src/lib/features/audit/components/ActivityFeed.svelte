<script lang="ts">
	import {
		attributionName,
		createDirectoryPicker,
		memberNamesQuery
	} from '#lib/features/users/index.ts';
	import { ListToolbar } from '#lib/components/data/index.ts';
	import type { DayRange } from '#lib/utils/day-range.ts';
	import { activityParams } from '../view-models';
	import { tenantActivityList } from '../queries';
	import ActivityFilters from './ActivityFilters.svelte';
	import ActivityTimeline from './ActivityTimeline.svelte';

	/**
	 * ActivityFeed: a company's audit feed with the "who did it" and date filters (Go: `GET /tenants/{id}/audit/events`,
	 * `actor`, `from`, `to`). ONE feed for the operator inside a company and for the company's own administrators.
	 * Its filters sit in the one list toolbar (`ListToolbar`): the Filters toggle opens them, and what is on shows as
	 * chips. Both are page state: the actor is a member (never in the URL, CLAUDE.md rule 10).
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
	let filtersOpen = $state(false);
	const chips = $derived([
		...(actor
			? [
					{
						key: 'actor',
						label: 'Who did it',
						value: actorLabel ?? '…',
						onRemove: () => (actor = '')
					}
				]
			: []),
		...(range.start || range.end
			? [
					{
						key: 'when',
						label: 'When',
						value: `${range.start || '…'} to ${range.end || '…'}`,
						onRemove: () => (range = { start: '', end: '' })
					}
				]
			: [])
	]);
	const activity = tenantActivityList(
		() => tenantId,
		() => activityParams(actor, range)
	);
</script>

{#snippet filters()}
	<ActivityFilters
		{picker}
		{actor}
		{actorLabel}
		{range}
		onActorChange={(v) => (actor = v)}
		onRangeChange={(v) => (range = v)}
	/>
{/snippet}

<div class="stack">
	<ListToolbar extraFilters={filters} {chips} bind:filtersOpen />
	<ActivityTimeline list={activity} />
</div>
