<script lang="ts" generics="T">
	import { Alert, EmptyState, Skeleton, Timeline } from '#lib/components/ui/index.ts';
	import type { TimelineEntry } from '#lib/utils/timeline-entry.ts';
	import InfiniteListFooter from '#lib/components/data/InfiniteListFooter.svelte';
	import { getListErrorMessage } from '#lib/api/error-messages.ts';
	import type { InfiniteList } from '#lib/hooks/index.ts';

	/**
	 * PagedTimeline: a keyset-paged event list (assignment history, call history) as ONE timeline. The caller maps
	 * a row to an entry; the list hook pages (newest first), so a long history costs one request per page.
	 */
	type Props = {
		list: InfiniteList<T>;
		toEntry: (row: T) => TimelineEntry;
		// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the icon registry's component type, as EmptyState takes it
		icon: any;
		/** Plural noun for the error line ("this lead's history"). */
		noun: string;
		emptyTitle: string;
		emptyDescription: string;
		testId: string;
	};
	let { list, toEntry, icon, noun, emptyTitle, emptyDescription, testId }: Props = $props();

	const entries = $derived(list.items.map(toEntry));
</script>

{#if list.state === 'pending'}
	<div class="stack stack-tight">
		{#each [0, 1] as i (i)}
			<Skeleton class="h-12 w-full rounded-md" />
		{/each}
	</div>
{:else if list.state === 'error'}
	<Alert variant="destructive">
		{getListErrorMessage(list.query.error, noun)}
	</Alert>
{:else if list.state === 'empty'}
	<EmptyState {icon} title={emptyTitle} description={emptyDescription} />
{:else}
	<Timeline.Root data-testid={testId}>
		{#each entries as e (e.id)}
			<Timeline.Item
				{icon}
				iconAccent={e.accent ?? 'primary'}
				title={e.title}
				time={e.time}
				datetime={e.datetime}
			>
				{#each e.lines as line, i (i)}
					<p class={i === 0 ? 'body-sm text-muted-foreground' : 'caption text-subtle-foreground'}>
						{line}
					</p>
				{/each}
			</Timeline.Item>
		{/each}
	</Timeline.Root>
	<InfiniteListFooter {list} />
{/if}
