<script lang="ts" generics="T">
	/**
	 * ListPane: the list pane of an app's AppFrame. A sticky header (the app's pebble, the heading, the app's one
	 * create action), the filters under it, then the keyset-paged rows with the states every list has: loading,
	 * failed (typed message, retry), empty, and the load-more footer. The caller renders a row (a `ListRow`);
	 * the pane never knows what a row is. Leads, orders and quotations are three of these.
	 */
	import type { Snippet } from 'svelte';
	import { _ } from 'svelte-i18n';
	import { getListErrorMessage } from '#lib/api/error-messages.ts';
	import type { InfiniteList } from '#lib/hooks/index.ts';
	import AppPebble from '#lib/components/ui/AppPebble.svelte';
	import { Alert, Button, EmptyState, Skeleton } from '#lib/components/ui/index.ts';
	import type { AppKey } from '#lib/config/nav.ts';
	import { APP_ICONS } from '#lib/config/nav-icons.ts';
	import InfiniteListFooter from './InfiniteListFooter.svelte';

	type Props = {
		list: InfiniteList<T>;
		row: Snippet<[T]>;
		rowKey: (item: T) => string;
		app: AppKey;
		/** the pane's heading ("Leads") */
		title: string;
		/** what the rows are, plural, for the error line ("leads") */
		noun: string;
		/** shown when the list is empty (a filter that matches nothing, or nothing yet) */
		empty: { title: string; description: string };
		/** the app's one create action, when the caller may create */
		action?: Snippet;
		/** search and filters */
		toolbar?: Snippet;
		testId: string;
	};
	let { list, row, rowKey, app, title, noun, empty, action, toolbar, testId }: Props = $props();

	const message = $derived(getListErrorMessage(list.query.error, noun));
</script>

<section aria-label={title} class="flex min-h-full flex-col" data-testid={testId}>
	<header class="bg-card border-border sticky top-0 z-10 flex flex-col gap-2 border-b p-3">
		<div class="flex items-center gap-2">
			<AppPebble {app} icon={APP_ICONS[app]} size="xs" />
			<h2 class="h6 min-w-0 flex-1 truncate">{title}</h2>
			{#if action}{@render action()}{/if}
		</div>
		{#if toolbar}{@render toolbar()}{/if}
	</header>

	{#if list.state === 'pending'}
		<div class="flex flex-col gap-1 p-3" role="status">
			<span class="sr-only">{$_('common.query.loadingNoun', { values: { noun } })}</span>
			{#each [0, 1, 2, 3] as i (i)}
				<Skeleton class="h-12 w-full rounded-md" />
			{/each}
		</div>
	{:else if list.state === 'error'}
		<div class="p-3">
			<Alert variant="destructive" title={$_('common.query.couldntLoad', { values: { noun } })}>
				<div class="stack stack-tight">
					<p>{message}</p>
					<div>
						<Button variant="ghost" size="sm" onclick={() => void list.query.refetch()}
							>{$_('common.query.tryAgain')}</Button
						>
					</div>
				</div>
			</Alert>
		</div>
	{:else if list.state === 'empty'}
		<EmptyState title={empty.title} description={empty.description} />
	{:else}
		<ul class="m-0 flex list-none flex-col p-1">
			{#each list.items as item (rowKey(item))}
				<li class="min-w-0">{@render row(item)}</li>
			{/each}
		</ul>
		<div class="px-3 pb-3"><InfiniteListFooter {list} /></div>
	{/if}
</section>
