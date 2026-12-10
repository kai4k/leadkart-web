<script lang="ts">
	/**
	 * A part of the page still loading: a status region whose words are real (visually hidden) text, over a skeleton
	 * (two bars by default, or the caller's). The pending state of `QueryState`, and what a page shows while its lazy
	 * chunk arrives (`LazyComponent`'s `fallback`).
	 */
	import type { Snippet } from 'svelte';
	import { Skeleton } from '#lib/components/ui/index.ts';

	type Props = {
		/** What is loading, as it is announced: "Loading members". */
		label: string;
		/** The placeholder; the default is two skeleton bars. */
		children?: Snippet;
	};
	let { label, children }: Props = $props();
</script>

<!-- A div with aria-label and no role is ignored by screen readers: a status region with real text. -->
<!-- No aria-busy: on a live region it lets assistive technology hold back the very announcement this is for. -->
<div class="stack stack-relaxed" role="status">
	<span class="sr-only">{label}</span>
	{#if children}
		{@render children()}
	{:else}
		<Skeleton class="h-7 w-1/2" />
		<Skeleton class="h-32 w-full rounded-md" />
	{/if}
</div>
