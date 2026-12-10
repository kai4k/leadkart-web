<script lang="ts">
	/**
	 * A part of the page still loading: a status region whose words are real (visually hidden) text, over a skeleton
	 * (two bars by default, or the caller's). The one loading block: `QueryState`'s pending state, what a page shows
	 * while its lazy chunk arrives (`LazyComponent`'s `fallback`), a `PagedList`'s first page, the org tree's level
	 * and the inbox. `class` sets the stack's rhythm and inset ("gap-1 p-3"); the default is the relaxed stack.
	 */
	import type { Snippet } from 'svelte';
	import { Skeleton } from '#lib/components/ui/index.ts';
	import { cn } from '#lib/utils/cn.ts';

	type Props = {
		/** What is loading, as it is announced: "Loading members". */
		label: string;
		/** The placeholder; the default is two skeleton bars. */
		children?: Snippet;
		/** The stack's rhythm and inset; `stack-relaxed` when none. */
		class?: string;
	};
	let { label, children, class: className }: Props = $props();
</script>

<!-- A div with aria-label and no role is ignored by screen readers: a status region with real text. -->
<!-- No aria-busy: on a live region it lets assistive technology hold back the very announcement this is for. -->
<div class={cn('stack', className ?? 'stack-relaxed')} role="status">
	<span class="sr-only">{label}</span>
	{#if children}
		{@render children()}
	{:else}
		<Skeleton class="h-7 w-1/2" />
		<Skeleton class="h-32 w-full rounded-md" />
	{/if}
</div>
