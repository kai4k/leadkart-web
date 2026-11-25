<script lang="ts">
	/**
	 * AppFrame: an app's working sheet with up to three panes: the section nav, the list and the detail, with a
	 * footer under them (spec 7.2). The sheet is a size container named `app-frame`, and every step reads ITS
	 * width, not the viewport's, so the same frame fits a full desk, a split pane or a dialog:
	 *
	 *   >= 1100 px   three panes, side by side (nav | list | detail)
	 *   >= 760 px    two panes (list | detail); the nav is a row above them (`SectionNav` is segmented there)
	 *   below 760    one pane: the list, or the detail while `detailOpen` is true, with a back control
	 *
	 * The grid is one fluid layout with no per-screen code. Each pane scrolls inside itself, never the frame, and
	 * nothing scrolls sideways (`min-w-0` panes). A region that is not given is not rendered and takes no room.
	 */
	import type { Snippet } from 'svelte';
	import { _ } from 'svelte-i18n';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { ArrowLeft, Icon } from '#lib/icons/index.ts';
	import { cn } from '#lib/utils/cn.ts';

	type Props = {
		nav?: Snippet;
		list: Snippet;
		detail?: Snippet;
		footer?: Snippet;
		/** one-pane mode: show the detail instead of the list (the back control clears it) */
		detailOpen?: boolean;
		class?: string;
	};
	let {
		nav,
		list,
		detail,
		footer,
		detailOpen = $bindable(false),
		class: className
	}: Props = $props();

	// the detail only takes the screen when there is one to show
	const showDetail = $derived(detail !== undefined && detailOpen);
	const panes = $derived(1 + (nav ? 1 : 0) + (detail ? 1 : 0));

	const pane = 'min-h-0 min-w-0 overflow-y-auto';
	const onePaneHidden = '@max-[760px]/app-frame:hidden';
</script>

<div
	data-slot="app-frame"
	class={cn(
		'@container/app-frame material-sheet rounded-sheet size-full min-h-0 overflow-hidden',
		className
	)}
>
	<div
		data-pane-count={panes}
		data-detail-open={showDetail}
		class={cn(
			'grid size-full min-h-0 grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)_auto] @min-[1100px]/app-frame:grid-rows-[minmax(0,1fr)_auto]',
			detail && '@min-[760px]/app-frame:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]',
			nav && '@min-[1100px]/app-frame:grid-cols-[var(--app-frame-nav-width)_minmax(0,1fr)]',
			nav &&
				detail &&
				'@min-[1100px]/app-frame:grid-cols-[var(--app-frame-nav-width)_minmax(0,2fr)_minmax(0,3fr)]'
		)}
	>
		{#if nav}
			<div
				data-region="nav"
				class={cn(
					pane,
					'border-border col-span-full row-start-1 border-b p-3 @min-[1100px]/app-frame:col-span-1 @min-[1100px]/app-frame:border-e @min-[1100px]/app-frame:border-b-0',
					showDetail && onePaneHidden
				)}
			>
				{@render nav()}
			</div>
		{/if}
		<div
			data-region="list"
			class={cn(
				pane,
				'border-border row-start-2 @min-[1100px]/app-frame:row-start-1',
				detail && '@min-[760px]/app-frame:border-e',
				showDetail && onePaneHidden
			)}
		>
			{@render list()}
		</div>
		{#if detail}
			<div
				data-region="detail"
				class={cn(
					pane,
					'row-start-2 @min-[1100px]/app-frame:row-start-1',
					!showDetail && onePaneHidden
				)}
			>
				<div class="p-3 @min-[760px]/app-frame:hidden">
					<Button variant="ghost" size="sm" onclick={() => (detailOpen = false)}>
						<Icon icon={ArrowLeft} size="sm" class="rtl:rotate-180" />{$_('common.back')}
					</Button>
				</div>
				{@render detail()}
			</div>
		{/if}
		{#if footer}
			<div
				data-region="footer"
				class="border-border col-span-full row-start-3 border-t px-4 py-3 @min-[1100px]/app-frame:row-start-2"
			>
				{@render footer()}
			</div>
		{/if}
	</div>
</div>
