<script lang="ts">
	/**
	 * ViewAllFooter: the one footer of every Home list card (the card shows the top rows, the rest is one click away).
	 * It draws what `shownFooter` (`row-widgets.ts`) resolved: the gate (only an app the caller may open, no footer when
	 * nothing is left) is decided there once, not here. The link's name names its card, so the "View all" links of one
	 * Home are told apart in a screen reader's link list; it starts with the words shown (label in name).
	 */
	import { goto } from '$app/navigation';
	import type { ResolvedPathname } from '$app/types';
	import { Button } from '#lib/components/ui/index.ts';
	import type { ShownFooter } from '../row-widgets.ts';

	let { footer }: { footer: ShownFooter } = $props();

	// a link that opens its list with page state (never the address): a plain click goes with the state, a modified click (a
	// new tab) is the plain link
	function handOver(e: MouseEvent) {
		const action = footer.action;
		if (!action?.state || e.defaultPrevented || e.button !== 0) return;
		if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
		e.preventDefault();
		void goto(action.href as ResolvedPathname, { state: action.state });
	}
</script>

<span class="text-muted-foreground text-meta min-w-0">{footer.note ?? ''}</span>
{#if footer.action}
	<Button
		variant="secondary"
		size="sm"
		href={footer.action.href}
		aria-label={footer.action.name}
		onclick={footer.action.state ? handOver : undefined}
	>
		{footer.action.label}
	</Button>
{/if}
