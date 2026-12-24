<script lang="ts">
	import { _ } from 'svelte-i18n';
	import {
		Badge,
		EmptyState,
		Skeleton,
		Timeline,
		type TimelineItemAccent
	} from '#lib/components/ui/index.ts';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { InfiniteListFooter } from '#lib/components/data/index.ts';
	import { Activity, User, Building2, Shield, AlertCircle, Send } from '#lib/icons/index.ts';
	import { codeCopy } from '#lib/api/code-copy.ts';
	import type { InfiniteList } from '#lib/hooks/index.ts';
	import { relativeTime } from '#lib/utils/format.ts';
	import { SvelteSet } from 'svelte/reactivity';
	import type { ActivityDto } from '../schemas';
	import { activityRow, type ActivityRow } from '../view-models';

	/**
	 * ActivityTimeline — keyset-paged vertical timeline of audit events, newest first.
	 *
	 * Props:
	 *   - list: the activity list itself (the caller creates it, filters and all). `QueryState` reads its query
	 *     whole, so a failure offers "Try again", a 403 or 404 is an answer (a warning, nothing to retry), and a
	 *     failed background refetch that may pass keeps the loaded events on screen. The footer reads the next page
	 *     as the end of the list comes into view, with a real "Load more" for keyboard users.
	 *
	 * The events are `ui/timeline` items. Design canon: Linear audit-log / GitHub timeline: icon,
	 * what happened, when, expandable payload, reference.
	 */

	let { list }: { list: InfiniteList<ActivityDto> } = $props();

	/** Per-event_type icon mapping — falls back to Activity. */
	const EVENT_ICONS: Record<string, typeof Activity> = {
		'tenant.created': Building2,
		'tenant.activated': Building2,
		'tenant.suspended': AlertCircle,
		'user.created': User,
		'user.deactivated': User,
		'user.reactivated': User,
		'user.role_assigned': Shield,
		'user.role_revoked': Shield,
		'person.globally_suspended': AlertCircle,
		'person.suspension_lifted': User
	};

	function iconFor(ev: ActivityDto, row: ActivityRow): typeof Activity {
		return row.kind === 'request' ? Send : (EVENT_ICONS[ev.event_type] ?? Activity);
	}

	/** Suspensions are drawn as warnings; everything else is neutral. */
	function accentFor(ev: ActivityDto): TimelineItemAccent {
		return EVENT_ICONS[ev.event_type] === AlertCircle ? 'warning' : 'neutral';
	}

	/** Expandable payload state per event ID. */
	let expanded = new SvelteSet<string>();

	function toggle(id: string) {
		if (expanded.has(id)) expanded.delete(id);
		else expanded.add(id);
	}

	const items = $derived(list.items);

	/** A request row's sentence; a route with no copy reads as its method's generic line. */
	const requestTitle = (request: NonNullable<ActivityRow['request']>): string =>
		$_(request.key, {
			default: $_(request.fallbackKey),
			values: request.export && {
				...request.export.values,
				list: $_(request.export.listKey, { default: $_('audit.export.name.fallback') })
			}
		});
</script>

<QueryState
	query={list.query}
	noun={$_('audit.timeline.noun')}
	isEmpty={() => list.items.length === 0 && !list.hasNextPage}
>
	{#snippet empty()}
		<EmptyState
			icon={Activity}
			title={$_('audit.timeline.emptyTitle')}
			description={$_('audit.timeline.emptyDescription')}
		/>
	{/snippet}
	{#snippet skeleton()}
		<div class="stack stack-tight" aria-hidden="true">
			{#each [0, 1, 2, 3, 4] as i (i)}
				<div class="grid grid-cols-[auto_1fr] gap-3">
					<Skeleton shape="circle" class="h-8 w-8" />
					<div class="stack stack-tight min-w-0">
						<Skeleton class="h-4 w-3/4" />
						<Skeleton class="h-3 w-1/4" />
					</div>
				</div>
			{/each}
		</div>
	{/snippet}
	<Timeline.Root aria-label={$_('audit.timeline.label')}>
		{#each items as ev (ev.id)}
			{@const isExpanded = expanded.has(ev.id)}
			{@const row = activityRow(ev)}
			{@const request = row.request}
			<Timeline.Item
				icon={iconFor(ev, row)}
				iconAccent={accentFor(ev)}
				title={request ? requestTitle(request) : row.title}
				time={relativeTime(ev.occurred_at)}
				datetime={ev.occurred_at}
			>
				{#if row.actorName}
					<p class="caption text-muted-foreground">{row.actorName}</p>
				{:else if row.bySupport}
					<p class="caption text-muted-foreground">{$_('audit.timeline.support')}</p>
				{/if}
				{#if !ev.succeeded}
					<!-- recorded, and it did not happen: an audit reader must not take a refused command for a change. Go's own error text is not shown: it can name a table or a constraint. -->
					<p class="caption cluster cluster-tight">
						<Badge variant="danger" size="sm">{$_('audit.timeline.failed')}</Badge>
					</p>
					{#if request}
						<!-- only a code the table knows: Go's own text and unknown codes are never shown -->
						{@const why = codeCopy(request.code)}
						{#if why}<p class="caption text-muted-foreground">{why}</p>{/if}
						{#if request.early}
							<p class="caption text-muted-foreground">{$_('audit.timeline.refusedEarly')}</p>
						{/if}
					{/if}
				{/if}
				{#if request && request.suppressed > 0}
					<p class="caption text-muted-foreground">
						{$_('audit.timeline.suppressed', { values: { n: request.suppressed } })}
					</p>
				{/if}
				{#if ev.trace_id}
					<p class="caption text-subtle-foreground font-mono">ref: {ev.trace_id}</p>
				{/if}
				<!-- a request row's payload also holds ids, tier flags and unknown codes: only what the lines above say is shown -->
				{#if !request && Object.keys(ev.payload).length > 0}
					<button
						type="button"
						class="caption text-primary-text focus-visible:ring-ring self-start hover:underline focus-visible:ring-2 focus-visible:outline-none"
						onclick={() => toggle(ev.id)}
						aria-expanded={isExpanded}
					>
						{isExpanded ? $_('audit.timeline.hideDetails') : $_('audit.timeline.showDetails')}
					</button>
					{#if isExpanded}
						<pre
							class="body-xs bg-muted text-muted-foreground mt-1 overflow-x-auto rounded-md p-2">{JSON.stringify(
								ev.payload,
								null,
								2
							)}</pre>
					{/if}
				{/if}
			</Timeline.Item>
		{/each}
	</Timeline.Root>

	<InfiniteListFooter {list} />
</QueryState>
