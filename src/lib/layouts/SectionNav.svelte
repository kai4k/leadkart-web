<script lang="ts">
	/**
	 * SectionNav: the sub-views of a section (account settings, tenant settings, an app's views). Plain links
	 * in a named `<nav>`; the current page is `aria-current="page"` (the one matcher `isNavActive`, so a child
	 * path keeps its item). An item's `count` is a neutral number, never a colour. It never wraps. The nav is a
	 * size container (`section-nav`) and reads its OWN width:
	 *
	 *   four items or fewer   a segmented control (a recessed trough, the current item raised on clay); labels
	 *                         truncate rather than wrap
	 *   more than four        below 640 px a popover menu whose trigger names the current item; from 640 px
	 *                         the same segmented control
	 *   in a 3-pane AppFrame  (container `app-frame`, 1100 px and up) a vertical list, whatever the count
	 *
	 * The segmented control is made of links, not tabs: the items are routes (WAI-ARIA: tabs linked to URLs
	 * use `<nav>`), so the tabs primitive, which switches panels in place, does not apply.
	 */
	import { page } from '$app/state';
	import { Icon, ChevronDown } from '#lib/icons/index.ts';
	import * as Popover from '#lib/components/ui/popover/index.ts';
	import { isNavActive } from '#lib/config/nav.ts';
	import { cn } from '#lib/utils/cn.ts';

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

	const link =
		'focus-visible:ring-ring rounded-control inline-flex w-full items-center gap-1.5 px-3 py-1.5 text-sm font-medium transition-colors outline-none focus-visible:ring-2';
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- hrefs come from the nav config or the section layout, already resolved -->
{#snippet row(item: Item)}
	{#if item.icon}<Icon icon={item.icon} size="xs" />{/if}
	<span class="min-w-0 flex-1 truncate">{item.label}</span>
	{#if item.count !== undefined}
		<span data-count class="text-muted-foreground text-xs tabular-nums">{item.count}</span>
	{/if}
{/snippet}

<nav aria-label={label} class="@container/section-nav w-full">
	{#if collapses}
		<Popover.Root bind:open>
			<Popover.Trigger
				data-section-nav-trigger
				class="material-trough rounded-control text-foreground focus-visible:ring-ring flex w-full items-center justify-between gap-2 px-3 py-2 text-start text-sm font-medium outline-none focus-visible:ring-2 @min-[640px]/section-nav:hidden @min-[1100px]/app-frame:hidden"
			>
				<span class="min-w-0 truncate">{current?.label ?? label}</span>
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
								class={cn(
									link,
									active
										? 'material-clay-sm text-foreground'
										: 'text-muted-foreground hover:bg-muted hover:text-foreground'
								)}
							>
								{@render row(item)}
							</a>
						</li>
					{/each}
				</ul>
			</Popover.Content>
		</Popover.Root>
	{/if}
	<ul
		class={cn(
			'material-trough rounded-control m-0 flex list-none flex-nowrap items-center gap-1 p-1 @min-[1100px]/app-frame:flex-col @min-[1100px]/app-frame:items-stretch',
			collapses && 'hidden @min-[640px]/section-nav:flex @min-[1100px]/app-frame:flex'
		)}
	>
		{#each items as item (item.href)}
			{@const active = item === current}
			<li class="min-w-0 flex-1 @min-[1100px]/app-frame:flex-none">
				<a
					href={item.href}
					aria-current={active ? 'page' : undefined}
					class={cn(
						link,
						active
							? 'material-clay-sm text-foreground'
							: 'text-muted-foreground hover:bg-muted hover:text-foreground'
					)}
				>
					{@render row(item)}
				</a>
			</li>
		{/each}
	</ul>
</nav>
<!-- eslint-enable svelte/no-navigation-without-resolve -->
