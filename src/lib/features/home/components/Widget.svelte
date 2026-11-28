<script lang="ts">
	/**
	 * Widget: one card of the Home grid. `Card.Root` (clay, with its column and row span) and `Card.Header` (the app's
	 * pebble, the title, the meta on the right) as the design system gives them, plus a body and an optional footer
	 * pinned under it. The slot says how wide and tall it is and which app heads it; the card adds nothing else.
	 *
	 * The Home's rows share the screen (Screen fit), so a card is as tall as its row, not as its content: its padding
	 * and gaps follow the block size (`--space-fit-*`), and a body taller than the room left scrolls inside the card,
	 * every line still there. While it scrolls and holds nothing to Tab to, the body is a named tab stop of its own
	 * (`createScrollFocusStop`, WCAG 2.1.1); a list of links is reached through its links.
	 */
	import type { Snippet } from 'svelte';
	import * as Card from '#lib/components/ui/card/index.ts';
	import { createScrollFocusStop } from '#lib/hooks/use-scroll-focus-stop.svelte.ts';
	import { cn } from '#lib/utils/cn.ts';
	import type { WidgetSlot } from '../home-layout.ts';

	type Props = {
		slot: WidgetSlot;
		title: string;
		/** One quiet phrase on the right: the period, the count ("6 to do"). */
		meta?: string;
		class?: string;
		/** The body's own classes (the campus lays its drawing and its station card out in it). */
		bodyClass?: string;
		children: Snippet;
		footer?: Snippet;
	};
	let { slot, title, meta, class: className, bodyClass, children, footer }: Props = $props();

	const stop = createScrollFocusStop({ watchChildren: true, unlessFocusable: true });
</script>

<Card.Root
	span={slot.span}
	rows={slot.rows}
	data-widget={slot.key}
	class={cn('min-w-0 gap-(--space-fit-sm) py-(--space-fit-sm)', `app-${slot.app}`, className)}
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
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<div
		{@attach stop.attach}
		data-part="widget-body"
		role={stop.needed ? 'region' : undefined}
		aria-label={stop.needed ? title : undefined}
		tabindex={stop.needed ? 0 : undefined}
		class={cn(
			'focus-visible:ring-ring flex min-h-0 flex-1 flex-col gap-(--space-fit-sm) overflow-y-auto rounded-control outline-none focus-visible:ring-2 focus-visible:ring-inset',
			bodyClass
		)}
	>
		{@render children()}
	</div>
	{#if footer}
		<Card.Footer class="mt-auto justify-between gap-3 pt-0 pb-(--space-fit-sm)"
			>{@render footer()}</Card.Footer
		>
	{/if}
</Card.Root>
