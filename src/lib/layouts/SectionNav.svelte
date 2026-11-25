<script lang="ts">
	/**
	 * SectionNav: the sub-views of a section (account settings, tenant settings, an app's views). Plain links
	 * in a named `<nav>`; the current page is `aria-current="page"` (the one matcher `isNavActive`, so a child
	 * path keeps its item). By default it is a segmented control: a recessed trough with the current item
	 * raised on clay, wrapping when the row is narrow. Inside an `AppFrame` with three panes (container
	 * `app-frame`, 1100 px and up) it is a vertical list. An item's `count` is a neutral number, never a colour.
	 */
	import { page } from '$app/state';
	import { Icon } from '#lib/icons/index.ts';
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
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- hrefs come from the nav config or the section layout, already resolved -->
<nav aria-label={label}>
	<ul
		class="material-trough rounded-control m-0 flex list-none flex-wrap items-center gap-1 p-1 @min-[1100px]/app-frame:flex-col @min-[1100px]/app-frame:items-stretch"
	>
		{#each items as item (item.href)}
			{@const active = isNavActive(page.url.pathname, item.href)}
			<li class="min-w-0">
				<a
					href={item.href}
					aria-current={active ? 'page' : undefined}
					class={cn(
						'focus-visible:ring-ring rounded-control inline-flex w-full items-center gap-1.5 px-3 py-1.5 text-sm font-medium transition-colors outline-none focus-visible:ring-2',
						active
							? 'material-clay-sm text-foreground'
							: 'text-muted-foreground hover:bg-muted hover:text-foreground'
					)}
				>
					{#if item.icon}<Icon icon={item.icon} size="xs" />{/if}
					<span class="min-w-0 flex-1 truncate">{item.label}</span>
					{#if item.count !== undefined}
						<span data-count class="text-muted-foreground text-xs tabular-nums">{item.count}</span>
					{/if}
				</a>
			</li>
		{/each}
	</ul>
</nav>
<!-- eslint-enable svelte/no-navigation-without-resolve -->
