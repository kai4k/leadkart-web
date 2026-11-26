<script lang="ts">
	/**
	 * Widget: one card of the Home grid. `Card.Root` (clay, with its column span) and `Card.Header` (the app's
	 * pebble, the title, the meta on the right) as the design system gives them, plus a body and an optional footer
	 * pinned under it. The slot says how wide it is and which app heads it; the card adds nothing else.
	 */
	import type { Snippet } from 'svelte';
	import * as Card from '#lib/components/ui/card/index.ts';
	import { cn } from '#lib/utils/cn.ts';
	import type { WidgetSlot } from '../home-layout.ts';

	type Props = {
		slot: WidgetSlot;
		title: string;
		/** One quiet phrase on the right: the period, the count ("6 to do"). */
		meta?: string;
		class?: string;
		children: Snippet;
		footer?: Snippet;
	};
	let { slot, title, meta, class: className, children, footer }: Props = $props();
</script>

<Card.Root
	span={slot.span}
	data-widget={slot.key}
	class={cn(
		'min-w-0',
		`app-${slot.app}`,
		slot.tall && '@min-[1100px]/widgets:row-span-2',
		className
	)}
>
	<Card.Header app={slot.app}>
		<Card.Title>{title}</Card.Title>
		{#snippet action()}
			{#if meta}<span class="text-meta text-muted-foreground">{meta}</span>{/if}
		{/snippet}
	</Card.Header>
	<div class="flex min-h-0 flex-1 flex-col gap-3">{@render children()}</div>
	{#if footer}
		<Card.Footer class="mt-auto justify-between gap-3 pt-0">{@render footer()}</Card.Footer>
	{/if}
</Card.Root>
