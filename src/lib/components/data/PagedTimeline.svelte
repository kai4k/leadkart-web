<script lang="ts" generics="T">
	import { Timeline } from '#lib/components/ui/index.ts';
	import type { TimelineEntry } from '#lib/utils/timeline-entry.ts';
	import type { InfiniteList } from '#lib/hooks/index.ts';
	import PagedList from './PagedList.svelte';

	/**
	 * PagedTimeline: a keyset-paged event list (assignment history, call history) as ONE timeline. The caller maps
	 * a row to an entry; the list hook pages (newest first), so a long history costs one request per page. The
	 * loading, failed, empty and load-more states are `PagedList`'s.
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
</script>

<PagedList {list} {noun} empty={{ icon, title: emptyTitle, description: emptyDescription }}>
	{#snippet body(rows)}
		<Timeline.Root data-testid={testId}>
			{#each rows.map(toEntry) as e (e.id)}
				<Timeline.Item
					{icon}
					iconAccent={e.accent ?? 'primary'}
					title={e.title}
					time={e.time}
					datetime={e.datetime}
				>
					{#each e.lines as line, i (i)}
						<p
							class={[
								'wrap-break-word whitespace-pre-line',
								i === 0 ? 'body-sm text-muted-foreground' : 'caption text-subtle-foreground'
							]}
						>
							{line}
						</p>
					{/each}
				</Timeline.Item>
			{/each}
		</Timeline.Root>
	{/snippet}
</PagedList>
