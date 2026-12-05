<script lang="ts">
	/**
	 * SectionNav: the sub-views of a section (account settings, tenant settings, an app's views). Plain links
	 * in a named `<nav>`; the current page is `aria-current="page"` (the one matcher `isNavActive`, so a child
	 * path keeps its item). An item's `count` is a neutral number, never a colour. It never wraps, and a name is
	 * never cut: the row scrolls inside its tray like the dock and the tab bar, with the same cue (a fade and an
	 * arrow at each edge that has more, `createOverflowScroll`), and keeps the current item in view. The nav is a
	 * size container (`section-nav`) and reads its OWN width:
	 *
	 *   four items or fewer   the segmented control (`ui/segmented`: a tray, the current item raised on clay)
	 *   more than four        below 640 px a popover menu whose trigger names the current item; from 640 px
	 *                         the same segmented control
	 *   in a 3-pane AppFrame  (container `app-frame`, 1100 px and up) a vertical list, whatever the count;
	 *                         a long name wraps
	 *
	 * The segmented control is made of links, not tabs: the items are routes (WAI-ARIA: tabs linked to URLs
	 * use `<nav>`), so the tabs primitive, which switches panels in place, does not apply.
	 */
	import { page } from '$app/state';
	import { _ } from 'svelte-i18n';
	import { Icon, ChevronDown } from '#lib/icons/index.ts';
	import * as Popover from '#lib/components/ui/popover/index.ts';
	import {
		segmentedTrack,
		segmentedItem,
		segmentedItemOn
	} from '#lib/components/ui/segmented/segmented.ts';
	import { fieldControlClass } from '#lib/components/form/field-control.ts';
	import { isNavActive } from '#lib/config/nav.ts';
	import { cn } from '#lib/utils/cn.ts';
	import { createOverflowScroll } from './overflow-scroll.svelte.ts';
	import ScrollCue from './ScrollCue.svelte';

	type Item = {
		href: string;
		label: string;
		count?: number;
		/** a lucide icon component */
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		icon?: any;
	};
	let { items, label }: { items: Item[]; label: string } = $props();

	// five or more do not fit a narrow row: they collapse into the popover there
	const MAX_SEGMENTED = 4;
	const collapses = $derived(items.length > MAX_SEGMENTED);
	const current = $derived(items.find((item) => isNavActive(page.url.pathname, item.href)));
	let open = $state(false);
	const rowId = $props.id();
	// the row scrolls inside its tray when its names do not fit: the current item stays in view
	const scroll = createOverflowScroll({ current: () => current });

	const link =
		'inline-flex w-full items-center gap-1.5 px-3 py-1.5 text-sm font-medium justify-center @min-[1100px]/app-frame:justify-start @min-[1100px]/app-frame:rounded-control';
	const linkState = (active: boolean) =>
		cn(segmentedItem, link, active ? segmentedItemOn : 'hover:bg-muted');
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- hrefs come from the nav config or the section layout, already resolved -->
{#snippet entry(item: Item, wraps: boolean)}
	{#if item.icon}<Icon icon={item.icon} size="xs" />{/if}
	<span class={wraps ? 'min-w-0' : 'whitespace-nowrap @min-[1100px]/app-frame:whitespace-normal'}>
		{item.label}
	</span>
	{#if item.count !== undefined}
		<span data-count aria-hidden="true" class="text-muted-foreground text-xs tabular-nums">
			{item.count}
		</span>
		<span class="sr-only">{$_('common.itemCount', { values: { count: item.count } })}</span>
	{/if}
{/snippet}

<nav aria-label={label} class="@container/section-nav w-full">
	{#if collapses}
		<Popover.Root bind:open>
			<Popover.Trigger
				data-section-nav-trigger
				aria-label={current ? `${label}: ${current.label}` : label}
				class={cn(
					fieldControlClass,
					'justify-between gap-2 text-start font-medium @min-[640px]/section-nav:hidden @min-[1100px]/app-frame:hidden'
				)}
			>
				<span class="min-w-0">{current?.label ?? label}</span>
				<Icon icon={ChevronDown} size="sm" class="text-muted-foreground shrink-0" />
			</Popover.Trigger>
			<Popover.Content
				align="start"
				class="w-(--bits-popover-anchor-width) gap-0 p-1"
				aria-label={label}
			>
				<ul class="m-0 flex list-none flex-col gap-0.5 p-0">
					{#each items as item (item.href)}
						{@const active = item === current}
						<li class="min-w-0">
							<a
								href={item.href}
								aria-current={active ? 'page' : undefined}
								onclick={() => (open = false)}
								class={cn(linkState(active), 'justify-start rounded-[var(--radius-control)]')}
							>
								{@render entry(item, true)}
							</a>
						</li>
					{/each}
				</ul>
			</Popover.Content>
		</Popover.Root>
	{/if}
	<!-- the tray stays whole; the row inside it scrolls, and fades under an arrow at an edge with more -->
	<div
		data-section-nav-row
		data-scroll-back={scroll.back || undefined}
		data-scroll-forward={scroll.forward || undefined}
		class={cn(
			segmentedTrack,
			'@min-[1100px]/app-frame:rounded-control relative w-full',
			collapses && 'hidden @min-[640px]/section-nav:flex @min-[1100px]/app-frame:flex'
		)}
	>
		<ScrollCue {scroll} side="back" controls={rowId} label={$_('shell.sectionNav.scrollBack')} />
		<div
			id={rowId}
			data-scroll-inside
			class="min-w-0 flex-1 overflow-x-auto @min-[1100px]/app-frame:overflow-visible"
			{@attach scroll.attach}
		>
			<ul
				data-scroll-track
				class="m-0 flex w-max min-w-full list-none flex-nowrap gap-1 p-0 @min-[1100px]/app-frame:w-full @min-[1100px]/app-frame:flex-col @min-[1100px]/app-frame:items-stretch"
			>
				{#each items as item (item.href)}
					{@const active = item === current}
					<li class="shrink-0 grow @min-[1100px]/app-frame:grow-0">
						<a
							href={item.href}
							aria-current={active ? 'page' : undefined}
							class={linkState(active)}
						>
							{@render entry(item, false)}
						</a>
					</li>
				{/each}
			</ul>
		</div>
		<ScrollCue
			{scroll}
			side="forward"
			controls={rowId}
			label={$_('shell.sectionNav.scrollForward')}
		/>
	</div>
</nav>
<!-- eslint-enable svelte/no-navigation-without-resolve -->
