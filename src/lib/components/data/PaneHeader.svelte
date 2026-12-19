<script lang="ts">
	/**
	 * The head of an AppFrame list pane: the app's pebble, the heading and the pane's action, then whatever stays
	 * above the rows (the list toolbar, the bulk bar). It stays put while the rows scroll; an open filter bar with many
	 * fields scrolls inside it, and it never takes more than 60% of the pane, so the rows stay reachable.
	 */
	import type { Snippet } from 'svelte';
	import AppPebble from '#lib/components/ui/AppPebble.svelte';
	import type { AppKey } from '#lib/config/nav.ts';
	import { APP_ICONS } from '#lib/config/nav-icons.ts';
	import { cn } from '#lib/utils/cn.ts';

	let {
		app,
		title,
		action,
		wrap = false,
		heading = $bindable(null),
		children
	}: {
		app: AppKey;
		title: string;
		/** what sits at the end of the title row: the create button, a badge, the pane's controls */
		action?: Snippet;
		/** the title row wraps (a pane with several controls beside the heading) */
		wrap?: boolean;
		/** the heading element (focusable from script only, WCAG 2.4.3) */
		heading?: HTMLElement | null;
		children?: Snippet;
	} = $props();
</script>

<header
	class="bg-card border-border flex max-h-[60%] shrink-0 flex-col gap-2 overflow-y-auto border-b p-3"
>
	<div class={cn('flex items-center gap-2', wrap && 'flex-wrap')}>
		<AppPebble {app} icon={APP_ICONS[app]} size="xs" />
		<h2
			bind:this={heading}
			tabindex="-1"
			class="h6 focus-visible:ring-ring min-w-0 flex-1 truncate outline-none focus-visible:ring-2"
		>
			{title}
		</h2>
		{@render action?.()}
	</div>
	{@render children?.()}
</header>
