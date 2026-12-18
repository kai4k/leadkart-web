<script lang="ts" generics="T">
	/**
	 * PagedList: the body of every keyset-paged list, with the states each one has: loading (skeleton rows and a
	 * status line), failed (the typed message and "Try again"), empty (the caller's empty state), the rows, and the
	 * load-more footer. The caller draws a row (`row`, inside the list's `<li>`), or the whole run of rows itself
	 * (`body`, for a timeline). `ListPane` (an app's list pane), `PagedTimeline` (a history) and the lists under a
	 * record are all this piece, so a list never forgets its error state.
	 */
	import type { Snippet } from 'svelte';
	import { _ } from 'svelte-i18n';
	import { getListErrorMessage } from '#lib/api/error-messages.ts';
	import type { InfiniteList } from '#lib/hooks/index.ts';
	import LoadingState from '#lib/components/feedback/LoadingState.svelte';
	import { Alert, Button, EmptyState, Skeleton } from '#lib/components/ui/index.ts';
	import { cn } from '#lib/utils/cn.ts';
	import InfiniteListFooter from './InfiniteListFooter.svelte';

	type Props = {
		list: InfiniteList<T>;
		/** what the rows are, plural, for the loading and error lines ("reminders", "this lead's calls") */
		noun: string;
		/** shown when the list is empty */
		empty: {
			title: string;
			description: string;
			// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the icon registry's component type, as EmptyState takes it
			icon?: any;
			/** a list narrowed by filters that matches nothing: the way out, clearing every one of them */
			clear?: () => void;
		};
		/** one row, drawn inside the list's `<li>` */
		row?: Snippet<[T]>;
		/** the row's identity, so a page that lands keeps the rows already drawn */
		rowKey?: (item: T) => string;
		/** the run of rows drawn by the caller instead of `row` (a timeline) */
		body?: Snippet<[readonly T[]]>;
		/** the pane's padding around every state (an app's list pane); none inside a card or tab */
		inset?: boolean;
		/** skeleton rows while the first page loads */
		skeletons?: number;
		testId?: string;
	};
	let {
		list,
		noun,
		empty,
		row,
		rowKey,
		body,
		inset = false,
		skeletons = 2,
		testId
	}: Props = $props();

	const message = $derived(getListErrorMessage(list.query.error, noun));
	const pad = $derived(inset ? 'p-3' : '');
</script>

{#if list.state === 'pending'}
	<LoadingState
		label={$_('common.query.loadingNoun', { values: { noun } })}
		class={cn('gap-1', pad)}
	>
		{#each Array.from({ length: skeletons }, (_x, i) => i) as i (i)}
			<Skeleton class="h-12 w-full rounded-md" />
		{/each}
	</LoadingState>
{:else if list.state === 'error'}
	<div class={pad}>
		<Alert variant="destructive" title={$_('common.query.couldntLoad', { values: { noun } })}>
			<div class="stack stack-tight">
				<p>{message}</p>
				<div>
					<Button variant="ghost" size="sm" onclick={() => void list.query.refetch()}>
						{$_('common.query.tryAgain')}
					</Button>
				</div>
			</div>
		</Alert>
	</div>
{:else if list.state === 'empty'}
	<EmptyState icon={empty.icon} title={empty.title} description={empty.description}>
		{#snippet action()}
			{#if empty.clear}
				<Button size="sm" variant="secondary" onclick={empty.clear}>
					{$_('list.clearFilters')}
				</Button>
			{/if}
		{/snippet}
	</EmptyState>
{:else if list.searching && list.items.length === 0}
	<LoadingState label={$_('common.list.searching')} class={cn('gap-1', pad)}>
		{#each Array.from({ length: skeletons }, (_x, i) => i) as i (i)}
			<Skeleton class="h-12 w-full rounded-md" />
		{/each}
	</LoadingState>
{:else}
	{#if body}
		{@render body(list.items)}
	{:else if row}
		<ul class={cn('m-0 flex list-none flex-col', inset ? 'p-1' : 'p-0')} data-testid={testId}>
			{#each list.items as item (rowKey ? rowKey(item) : item)}
				<li class="min-w-0">{@render row(item)}</li>
			{/each}
		</ul>
	{/if}
	<div class={inset ? 'px-3 pb-3' : ''}><InfiniteListFooter {list} /></div>
{/if}
