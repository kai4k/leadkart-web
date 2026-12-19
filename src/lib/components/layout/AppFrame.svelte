<script lang="ts">
	/**
	 * AppFrame: an app's working sheet with up to three panes: the section nav, the list and the detail, with a
	 * footer under them (spec 7.2). The sheet is a size container named `app-frame`, and every step reads ITS
	 * width, not the viewport's, so the same frame fits a full desk, a split pane or a dialog:
	 *
	 *   >= pane-3    three panes, side by side (nav | list | detail)  (`--container-pane-3`, 68.75rem: 1100 px)
	 *   >= pane-2    two panes (list | detail); the nav is a row above them (`SectionNav` is segmented there)
	 *                (`--container-pane-2`, 47.5rem: 760 px)
	 *   below        one pane: the list; while `detailOpen` is true the record opens as the milk `Sheet` over it
	 *                (bottom side; its close button and Escape clear `detailOpen`; focus returns to the opener)
	 *
	 * The frame does not touch the URL: the caller owns `detailOpen`, in one pane exactly as in two.
	 *
	 * The `footer` region spans every pane: it is for frame-wide actions only. An action that belongs to the
	 * record (dispatch this order) goes in the `footer` of the record's `DetailPane`, so it is a pane's reserved
	 * footer row in two and three panes and the sheet's in one.
	 *
	 * The grid is one fluid layout with no per-screen code. Each pane scrolls inside itself, never the frame, and
	 * nothing scrolls sideways (`min-w-0` panes). A region that is not given is not rendered and takes no room.
	 *
	 * Below the screen-fit floor (the `short` screen, src/app.css) the sheet takes its natural height and the screen
	 * scrolls, so a long list scrolls the page: the detail pane then sticks in the screen (under its banners,
	 * `--screen-sticky-start`), and scrolls inside itself with its DetailPane's footer at its end, so the open record
	 * never scrolls away. It is no taller than `--app-frame-pane-block` (theme/layouts.css): the screen in sight less
	 * what follows the sheet (the page's end) and, before the first scroll, less what is above the panes (measured
	 * here), so its heading and footer are in sight at the top and at the end of the list. It sticks within the grid,
	 * so this frame's own `footer` row should be room it travels through, not room it loses: not observed with a
	 * footer page, as no product page passes `footer` yet (the shell fixture's `?frame=footer` cannot tell the two
	 * apart). The sheet clips instead of hiding its overflow there: a clip is not
	 * a scroll container, so the pane sticks to the screen, not the sheet. Both rules are theme/layouts.css's, under its
	 * one `@variant short` (a `short:` utility per declaration would repeat the condition for each).
	 */
	import type { Snippet } from 'svelte';
	import { _ } from 'svelte-i18n';
	import * as Sheet from '#lib/components/ui/sheet/index.ts';
	import { createScrollFocusStop } from '#lib/hooks/use-scroll-focus-stop.svelte.ts';
	import { cn } from '#lib/utils/cn.ts';

	type Props = {
		nav?: Snippet;
		list: Snippet;
		detail?: Snippet;
		footer?: Snippet;
		/** one-pane mode: the record is open in the sheet (closing the sheet clears it) */
		detailOpen?: boolean;
		/** one-pane mode: what a screen reader announces for the sheet ("Order 1042"); defaults to "Details" */
		detailTitle?: string;
		/** the list pane's name while it is a tab stop of its own (a settings section: "Profile"); defaults to "Section" */
		listTitle?: string;
		class?: string;
	};
	let {
		nav,
		list,
		detail,
		footer,
		detailOpen = $bindable(false),
		detailTitle,
		listTitle,
		class: className
	}: Props = $props();

	// the detail only takes the screen when there is one to show
	const showDetail = $derived(detail !== undefined && detailOpen);

	// The detail pane scrolls when what stands in it is taller than the frame. A record's DetailPane is its own stop; an
	// app's overview there (a summary with no control, e.g. Purchase's payables) is not, so the region is a named tab
	// stop while it scrolls and holds nothing focusable (axe scrollable-region-focusable, WCAG 2.1.1).
	const detailStop = createScrollFocusStop({ unlessFocusable: true, watchChildren: true });
	// The list pane is the same: a settings section is this pane, and a read-only one (every field disabled) taller
	// than the frame holds nothing to Tab to.
	const listStop = createScrollFocusStop({ unlessFocusable: true, watchChildren: true });

	// One pane is a container query in CSS (below `--container-pane-2`, 47.5rem), and the Sheet is a JavaScript
	// surface, so the frame measures itself against the same step: a container query's rem is the root's font size. An
	// unmeasured frame (width 0, the server render) is not one pane.
	const ONE_PANE_BELOW_REM = 47.5;
	let frame = $state<HTMLElement | null>(null);
	// a measurement of the DOM (ResizeObserver), so it is written by the effect, not derived
	let onePane = $state(false);
	$effect(() => {
		const el = frame;
		if (!el) return;
		const read = () => {
			const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
			onePane = el.clientWidth > 0 && el.clientWidth < ONE_PANE_BELOW_REM * rem;
		};
		read();
		const observer = new ResizeObserver(read);
		observer.observe(el);
		return () => observer.disconnect();
	});
	const panes = $derived(1 + (nav ? 1 : 0) + (detail ? 1 : 0));

	// Where the panes start, from the top of the screen that scrolls them (the banners, the page's head and the
	// section nav above): a sticky detail pane below the floor is no taller than the screen under it, so its footer is
	// in sight before the first scroll (`--app-frame-pane-block`). Read from the list pane, which never sticks, and
	// again whenever the screen or anything in it changes size. Not in a screen (a fixture), nothing is written.
	function measurePaneOffset(list: HTMLElement) {
		const el = list.closest<HTMLElement>('[data-slot="app-frame"]');
		const screen = list.closest<HTMLElement>('[data-shell="screen"]');
		if (!el || !screen) return;
		const write = () => {
			const offset =
				list.getBoundingClientRect().top - screen.getBoundingClientRect().top + screen.scrollTop;
			el.style.setProperty('--app-frame-pane-offset', `${offset}px`);
		};
		const observer = new ResizeObserver(write);
		for (const box of [screen, ...screen.children]) observer.observe(box);
		write();
		return () => {
			observer.disconnect();
			el.style.removeProperty('--app-frame-pane-offset');
		};
	}

	// positioned, so what is absolute inside a pane (a visually hidden span) scrolls with it, never the screen
	const pane = 'relative min-h-0 min-w-0 overflow-y-auto';
	const onePaneHidden = '@max-pane-2/app-frame:hidden';
</script>

<div
	bind:this={frame}
	data-slot="app-frame"
	class={cn(
		'material-sheet rounded-sheet @container/app-frame size-full min-h-0 overflow-hidden',
		className
	)}
>
	<div
		data-pane-count={panes}
		data-detail-open={showDetail}
		class={cn(
			'@min-pane-3/app-frame:grid-rows-[minmax(0,1fr)_auto] grid size-full min-h-0 grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)_auto]',
			detail && '@min-pane-2/app-frame:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]',
			nav && '@min-pane-3/app-frame:grid-cols-[var(--app-frame-nav-width)_minmax(0,1fr)]',
			nav &&
				detail &&
				'@min-pane-3/app-frame:grid-cols-[var(--app-frame-nav-width)_minmax(0,2fr)_minmax(0,3fr)]'
		)}
	>
		{#if nav}
			<div
				data-region="nav"
				class={cn(
					pane,
					'border-border @min-pane-3/app-frame:col-span-1 @min-pane-3/app-frame:border-e @min-pane-3/app-frame:border-b-0 col-span-full row-start-1 border-b p-3'
				)}
			>
				{@render nav()}
			</div>
		{/if}
		<!-- svelte-ignore a11y_no_noninteractive_tabindex (a scroll region a keyboard user must be able to scroll) -->
		<div
			{@attach measurePaneOffset}
			data-region="list"
			class={cn(
				pane,
				'focus-visible:ring-ring border-border @min-pane-3/app-frame:row-start-1 row-start-2 focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset',
				detail && '@min-pane-2/app-frame:border-e'
			)}
			role={listStop.needed ? 'region' : undefined}
			aria-label={listStop.needed ? (listTitle ?? $_('common.section')) : undefined}
			tabindex={listStop.needed ? 0 : undefined}
			{@attach listStop.attach}
		>
			{@render list()}
		</div>
		{#if detail && !onePane}
			<!-- before the frame is measured (the server render) the one-pane CSS keeps it out of sight -->
			<!-- svelte-ignore a11y_no_noninteractive_tabindex (a scroll region a keyboard user must be able to scroll) -->
			<div
				data-region="detail"
				class={cn(
					pane,
					'focus-visible:ring-ring @min-pane-3/app-frame:row-start-1 row-start-2 focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset',
					onePaneHidden
				)}
				role={detailStop.needed ? 'region' : undefined}
				aria-label={detailStop.needed ? (detailTitle ?? $_('common.details')) : undefined}
				tabindex={detailStop.needed ? 0 : undefined}
				{@attach detailStop.attach}
			>
				{@render detail()}
			</div>
		{/if}
		{#if footer}
			<div
				data-region="footer"
				class="border-border @min-pane-3/app-frame:row-start-2 col-span-full row-start-3 border-t px-4 py-3"
			>
				{@render footer()}
			</div>
		{/if}
	</div>
</div>

{#if detail && onePane}
	<!-- one pane: the record opens as the milk Sheet over the list (focus returns to the row that opened it) -->
	<Sheet.Root bind:open={() => showDetail, (next) => (detailOpen = next)}>
		<!-- the close control is a Back control (spec 7.2): it returns to the list the sheet opened over -->
		<Sheet.Content
			side="bottom"
			title={detailTitle ?? $_('common.details')}
			titleHidden
			closeLabel={$_('common.back')}
			class="max-h-[90dvh]"
		>
			<!-- a column, so a DetailPane fills the sheet and keeps its footer row under its scrolling body -->
			<Sheet.Body class="flex flex-col">{@render detail()}</Sheet.Body>
		</Sheet.Content>
	</Sheet.Root>
{/if}
