<script lang="ts" generics="T">
	/**
	 * ListPane: the list pane of an app's AppFrame. A header that stays put (the app's pebble, the heading, the app's
	 * one create action), the filters under it, then the keyset-paged rows, scrolling in a region of their own with the states every list has: loading,
	 * failed (typed message, retry), empty, and the load-more footer (`PagedList`). The caller renders a row (a
	 * `ListRow`); the pane never knows what a row is. Every app built on `AppFrame` has its list here.
	 */
	import type { Snippet } from 'svelte';
	import { _ } from 'svelte-i18n';
	import type { InfiniteList } from '#lib/hooks/use-infinite-list.svelte.ts';
	import type { BulkSelection } from '#lib/hooks/use-bulk-selection.svelte.ts';
	import AppPebble from '#lib/components/ui/AppPebble.svelte';
	import type { AppKey } from '#lib/config/nav.ts';
	import { APP_ICONS } from '#lib/config/nav-icons.ts';
	import { focusListRegion } from './focus-list';
	import BulkActionBar, { type BulkAction } from './BulkActionBar.svelte';
	import PagedList from './PagedList.svelte';
	import PaneRow from './PaneRow.svelte';
	import {
		createKeyboardListNav,
		type KeyboardListNav
	} from '#lib/hooks/use-keyboard-list-nav.svelte.ts';
	import { getShellBottomSlot } from '#lib/layouts/shell-bottom-slot.svelte.ts';
	import { useShortcuts } from '#lib/hooks/use-shortcuts.svelte.ts';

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
		empty: { title: string; description: string; clear?: () => void };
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
		/**
		 * The register layout, in the rows' place while there are rows (`ListRegister`): loading, failed and empty stay
		 * the rows' own states.
		 */
		register?: Snippet;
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
		bulkActions = [],
		register
	}: Props = $props();

	// the list's keys (config/shortcuts.ts, 'lists'), the one list keyboard (createKeyboardListNav, APG roving
	// tabindex): one row is the tab stop; j / k and the arrows walk the rows, Home / End jump to the ends, Enter opens
	// one (the row is a link or a button), x picks it in a bulk list (Space too: ListRow); / is the search's
	// (ListToolbar), n the shell's (Topbar)
	const nav = createKeyboardListNav<T>({
		getId: (item) => rowKey(item),
		onToggleSelect: (item) => selection?.toggle(rowKey(item))
	});
	$effect.pre(() => nav.setItems(list.items));
	useShortcuts(() => [
		'list-next',
		'list-prev',
		'list-ends',
		'list-open',
		...(selection ? (['list-select'] as const) : [])
	]);
	const slot = getShellBottomSlot();
	const barInline = $derived((selection?.count ?? 0) > 0 && !slot?.phone);
	// the bar leaves with the selection: focus goes to the rows, not <body> (the bar's button that opened a dialog is gone)
	let wasInline = false;
	$effect(() => {
		const inline = barInline;
		const gone = wasInline && !inline;
		wasInline = inline;
		if (!gone) return;
		const ended = new AbortController();
		void focusListRegion(ended.signal);
		return () => ended.abort();
	});
	const indexOf = $derived(new Map(list.items.map((item, i) => [rowKey(item), i])));
</script>

{#snippet paneRow(item: T)}
	<PaneRow
		id={rowKey(item)}
		index={indexOf.get(rowKey(item)) ?? -1}
		nav={nav as KeyboardListNav<unknown>}
		{selection}
	>
		{@render row(item)}
	</PaneRow>
{/snippet}

<!-- The header stays above the rows and the rows scroll in a region of their own: a sticky header inside the scroller
	 covered the row that scrolled under it (a focused or clicked row landed beneath it; WCAG 2.4.11). An open filter bar
	 with many fields scrolls inside the header, which never takes more than 60% of the pane, so the rows stay reachable. -->

<section aria-label={title} class="flex h-full min-h-0 flex-col" data-testid={testId}>
	<!-- one polite live region that outlives the bar: a region that mounts with its text is often not read the first time -->
	{#if selection}
		<p class="sr-only" role="status" aria-live="polite">
			{barInline ? $_('list.selected', { values: { count: selection.count } }) : ''}
		</p>
	{/if}
	<header
		class="bg-card border-border flex max-h-[60%] shrink-0 flex-col gap-2 overflow-y-auto border-b p-3"
	>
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
		<!-- while rows are selected the bulk bar takes the toolbar's place in the same footprint (one row, no added height);
			 on a phone the bar is the tab bar's (it stays mounted here to claim that place) and the toolbar stays -->
		{#if selection && selection.count > 0}
			<BulkActionBar {selection} actions={bulkActions} class="static" announce={false} />
		{/if}
		{#if !barInline && toolbar}
			{@render toolbar()}
		{/if}
	</header>

	{#if register && list.items.length > 0}
		<div class="min-h-0 flex-1 overflow-y-auto p-3">{@render register()}</div>
	{:else}
		<!-- svelte-ignore a11y_no_static_element_interactions (the rows' own links and buttons take the focus; this only walks it) -->
		<div
			data-part="rows"
			data-roving-root
			class="min-h-0 flex-1 overflow-y-auto"
			onkeydown={nav.handleKey}
			onfocusin={nav.onFocusIn}
			onfocusout={nav.onFocusOut}
		>
			<PagedList {list} {noun} {empty} row={paneRow} {rowKey} inset skeletons={4} />
		</div>
	{/if}
</section>
