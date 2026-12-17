<script lang="ts" generics="T">
	/**
	 * ListPane: the list pane of an app's AppFrame. A header that stays put (the app's pebble, the heading, the app's
	 * one create action), the filters under it, then the keyset-paged rows, scrolling in a region of their own with the states every list has: loading,
	 * failed (typed message, retry), empty, and the load-more footer (`PagedList`). The caller renders a row (a
	 * `ListRow`); the pane never knows what a row is. Every app built on `AppFrame` has its list here.
	 */
	import type { Snippet } from 'svelte';
	import type { InfiniteList } from '#lib/hooks/use-infinite-list.svelte.ts';
	import type { BulkSelection } from '#lib/hooks/use-bulk-selection.svelte.ts';
	import AppPebble from '#lib/components/ui/AppPebble.svelte';
	import type { AppKey } from '#lib/config/nav.ts';
	import { APP_ICONS } from '#lib/config/nav-icons.ts';
	import BulkActionBar, { type BulkAction } from './BulkActionBar.svelte';
	import PagedList from './PagedList.svelte';
	import SelectableRow from './SelectableRow.svelte';
	import { inOverlay, isPlainShortcut } from '#lib/utils/typing-target.ts';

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
		/**
		 * The heading element (focusable from script only): where an action puts focus back when the control that
		 * started it is gone (WCAG 2.4.3).
		 */
		heading?: HTMLElement | null;
		/**
		 * Bulk selection (the one bulk path, spec §5): each `ListRow` gets a checkbox (Space toggles it), and while rows
		 * are selected the bulk bar shows in the pane's head (on a phone, in the tab bar's place).
		 */
		selection?: BulkSelection<{ id: string }>;
		/** every bulk action of the list: an entry of the feature's `bulk-actions.ts` array, never a bar of its own */
		bulkActions?: BulkAction[];
	};
	let {
		list,
		row,
		rowKey,
		app,
		title,
		noun,
		empty,
		action,
		toolbar,
		testId,
		heading = $bindable(null),
		selection,
		bulkActions = []
	}: Props = $props();

	// the list's keys (config/shortcuts.ts, 'lists'): j / k and the arrows walk the rows, Enter opens one (the row is a
	// link or a button), x or Space picks it in a bulk list (ListRow), / goes to the search (n, the app's New, is the
	// shell's: Topbar)
	let section = $state<HTMLElement | null>(null);
	const STEP: Record<string, 1 | -1> = { j: 1, ArrowDown: 1, k: -1, ArrowUp: -1 };

	function onRowsKeydown(e: KeyboardEvent) {
		const step = STEP[e.key];
		if (step === undefined || !isPlainShortcut(e) || !(e.target instanceof Element)) return;
		const rows = [
			...(section?.querySelectorAll<HTMLElement>('[data-part="rows"] [data-slot="list-row"]') ?? [])
		];
		const at = rows.findIndex((r) => r.contains(e.target as Element));
		const next = rows[at < 0 ? 0 : at + step];
		const main = next?.querySelector<HTMLElement>(':scope > a, :scope > button');
		if (!main) return;
		e.preventDefault();
		main.focus();
		main.scrollIntoView?.({ block: 'nearest' });
	}

	function onWindowKeydown(e: KeyboardEvent) {
		if (!isPlainShortcut(e) || inOverlay(document.activeElement)) return;
		if (e.key !== '/') return;
		const search = section?.querySelector<HTMLElement>('header input[type="search"], header input');
		if (!search) return;
		e.preventDefault();
		search.focus();
	}
</script>

{#snippet selectableRow(item: T)}
	{#if selection}
		<SelectableRow id={rowKey(item)} {selection}>{@render row(item)}</SelectableRow>
	{/if}
{/snippet}

<!-- The header stays above the rows and the rows scroll in a region of their own: a sticky header inside the scroller
	 covered the row that scrolled under it (a focused or clicked row landed beneath it; WCAG 2.4.11). -->
<svelte:window onkeydown={onWindowKeydown} />

<section
	bind:this={section}
	aria-label={title}
	class="flex h-full min-h-0 flex-col"
	data-testid={testId}
>
	<header class="bg-card border-border flex shrink-0 flex-col gap-2 border-b p-3">
		<div class="flex items-center gap-2">
			<AppPebble {app} icon={APP_ICONS[app]} size="xs" />
			<h2
				bind:this={heading}
				tabindex="-1"
				class="h6 focus-visible:ring-ring min-w-0 flex-1 truncate outline-none focus-visible:ring-2"
			>
				{title}
			</h2>
			{#if action}{@render action()}{/if}
		</div>
		{#if toolbar}{@render toolbar()}{/if}
		{#if selection}<BulkActionBar {selection} actions={bulkActions} class="static" />{/if}
	</header>

	<!-- svelte-ignore a11y_no_static_element_interactions (the rows' own links and buttons take the focus; this only walks it) -->
	<div data-part="rows" class="min-h-0 flex-1 overflow-y-auto" onkeydown={onRowsKeydown}>
		<PagedList
			{list}
			{noun}
			{empty}
			row={selection ? selectableRow : row}
			{rowKey}
			inset
			skeletons={4}
		/>
	</div>
</section>
