<script lang="ts">
	/**
	 * Widget: one card of the Home board. `Card.Root` (clay) and `Card.Header` (the app's pebble, the title, the meta
	 * on the right) as the design system gives them, plus a body and an optional footer pinned under it. The slot
	 * says which app heads it; the card adds nothing else.
	 *
	 * A card is as tall as what it holds (Home is a dashboard: nothing clips or scrolls inside a card); its padding and
	 * gaps follow the block size (`--space-fit-*`), so a short screen gets a denser card, never a cut one.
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
		/** The body's own classes (the campus makes its body the container its stage lays out by). */
		bodyClass?: string;
		children: Snippet;
		footer?: Snippet;
	};
	let { slot, title, meta, class: className, bodyClass, children, footer }: Props = $props();
</script>

<Card.Root
	data-widget={slot.key}
	data-first-screen={slot.firstScreen ? '' : undefined}
	class={cn('min-w-0 gap-(--space-fit-xs) py-(--space-fit-sm)', `app-${slot.app}`, className)}
>
	<Card.Header app={slot.app}>
		<!-- the title keeps its line; the meta takes what is left of it and is cut short on a narrow card (whole on
		     hover), so a narrow card never wraps its title to make room for a quiet phrase -->
		<div class="flex min-w-0 items-baseline gap-2">
			<Card.Title class="max-w-full shrink-0">{title}</Card.Title>
			{#if meta}<span title={meta} class="text-meta text-muted-foreground ms-auto min-w-0 truncate"
					>{meta}</span
				>{/if}
		</div>
	</Card.Header>
	<div data-part="widget-body" class={cn('flex flex-col gap-(--space-fit-sm)', bodyClass)}>
		{@render children()}
	</div>
	{#if footer}
		<Card.Footer class="mt-auto justify-between gap-3 pt-0 pb-(--space-fit-sm)"
			>{@render footer()}</Card.Footer
		>
	{/if}
</Card.Root>
