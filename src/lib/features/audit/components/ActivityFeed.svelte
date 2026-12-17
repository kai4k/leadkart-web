<script lang="ts">
	import {
		attributionName,
		createDirectoryPicker,
		memberNamesQuery
	} from '#lib/features/users/index.ts';
	import { ListToolbar } from '#lib/components/data/index.ts';
	import type { DayRange } from '#lib/utils/day-range.ts';
	import { _ } from 'svelte-i18n';
	import { activityParams, whenChip, type WhenChip } from '../view-models';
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
	const when = $derived(whenChip(range));
	// the chosen days as the app shows a day, as the field's label names them
	function whenText(chip: WhenChip): string {
		if (chip.kind === 'between') return $_('audit.filters.between', { values: chip });
		if (chip.kind === 'from') return $_('audit.filters.from', { values: chip });
		return $_('audit.filters.until', { values: chip });
	}
	const chips = $derived([
		...(actor
			? [
					{
						key: 'actor',
						label: $_('audit.filters.who'),
						value: actorLabel ?? '…',
						onRemove: () => (actor = '')
					}
				]
			: []),
		...(when
			? [
					{
						key: 'when',
						label: $_('audit.filters.when'),
						value: whenText(when),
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
