<script lang="ts">
	/**
	 * ViewAllFooter: the one footer of every Home list card (the card shows the top rows, the rest is one click away).
	 * It draws what `shownFooter` (`row-widgets.ts`) resolved: the gate (only an app the caller may open, no footer when
	 * nothing is left) is decided there once, not here. The link's name names its card, so the "View all" links of one
	 * Home are told apart in a screen reader's link list; it starts with the words shown (label in name).
	 */
	import { Button } from '#lib/components/ui/index.ts';
	import { handOver } from '../home-drill-links.ts';
	import type { ShownFooter } from '../row-widgets.ts';

	let { footer }: { footer: ShownFooter } = $props();
</script>

<span class="text-muted-foreground text-meta min-w-0">{footer.note ?? ''}</span>
{#if footer.action}
	<Button
		variant="secondary"
		size="sm"
		href={footer.action.href}
		aria-label={footer.action.name}
		onclick={handOver(footer.action)}
	>
		{footer.action.label}
	</Button>
{/if}
