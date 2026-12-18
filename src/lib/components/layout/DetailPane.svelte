<script lang="ts" module>
	/** The placeholder a detail pane shows while its record loads (`QueryState`'s `skeleton`). */
	export { detailSkeleton };
</script>

<script lang="ts">
	/**
	 * DetailPane: the one shape of a record in an `AppFrame` detail pane (or, in one pane, its milk sheet): a header
	 * (an optional `leading` avatar, the `title`, a `meta` line, the `badge` cluster at the end), the body, and the
	 * pane's reserved footer for the record's actions (spec 7.2 `ActionFooter`).
	 *
	 * The footer is a row of its own at the end of the pane, never sticky and never over the content: the body
	 * scrolls above it. A pane with no `footer` has no row. Its actions sit in one `ActionFooter` (`between`, one
	 * row): a destructive or secondary action first, the main one last at the end edge; a lone action holds the end
	 * edge, so nobody pads the row with an empty spacer. `footerNote` is a line under the actions (an action's
	 * failure).
	 */
	import type { Snippet } from 'svelte';
	import ActionFooter from '#lib/components/form/ActionFooter.svelte';
	import { Skeleton } from '#lib/components/ui/index.ts';
	import { createScrollFocusStop } from '#lib/hooks/use-scroll-focus-stop.svelte.ts';
	import { RECORD_SHORTCUT, type RecordKey } from '#lib/config/shortcuts.ts';
	import { useShortcuts } from '#lib/hooks/use-shortcuts.svelte.ts';
	import { isPlainShortcut, singleKeysOn } from '#lib/utils/typing-target.ts';

	type Props = {
		/** the record's name: the pane's heading */
		title: Snippet;
		/** the line under the name (number, date, contact) */
		meta?: Snippet;
		/** before the name: an avatar or a mark */
		leading?: Snippet;
		/** at the end of the header: the status badge, and a quiet action beside it (Edit, Copy) */
		badge?: Snippet;
		children: Snippet;
		/** the record's actions; omit it when none is offered (no empty footer row) */
		footer?: Snippet;
		footerNote?: Snippet;
		testId?: string;
		/**
		 * The heading element (focusable from script only): where an action puts focus back when the control that
		 * started it is gone (WCAG 2.4.3), e.g. the footer action a result removed.
		 */
		heading?: HTMLElement | null;
		/**
		 * The record's keys while focus is in the pane (`config/shortcuts.ts`, 'record'):
		 * `c` call, `w` WhatsApp, `l` log a call, `e` edit; each the same action as its button. Never while typing.
		 */
		keys?: Partial<Record<RecordKey, () => void>>;
	};
	let {
		title,
		meta,
		leading,
		badge,
		children,
		footer,
		footerNote,
		testId,
		heading = $bindable(null),
		keys
	}: Props = $props();

	// the sheet lists the keys this record answers, and only those
	useShortcuts(() =>
		(Object.keys(keys ?? {}) as RecordKey[])
			.filter((k) => keys?.[k] !== undefined)
			.map((k) => RECORD_SHORTCUT[k])
	);

	function onkeydown(e: KeyboardEvent) {
		if (!keys || e.shiftKey || !singleKeysOn() || !isPlainShortcut(e)) return;
		const run = keys[e.key.toLowerCase() as RecordKey];
		if (!run) return;
		e.preventDefault();
		run();
	}
	// the body scrolls: a record with no control in it (read-only facts) is still scrolled by keyboard, so while it
	// scrolls and holds nothing to Tab to, the body takes focus itself, as a region named by the record (WCAG 2.1.1;
	// axe scrollable-region-focusable). A record that fits, or has a control, adds no tab stop.
	const uid = $props.id();
	const titleId = `${uid}-title`;
	const stop = createScrollFocusStop({ unlessFocusable: true, watchChildren: true });
</script>

{#snippet detailSkeleton()}
	<div class="flex flex-col gap-3 p-4">
		<Skeleton class="h-12 w-1/2" />
		<Skeleton class="h-32 w-full rounded-md" />
	</div>
{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions (the record's keys reach it from the controls inside) -->
<div
	data-slot="detail-pane"
	data-testid={testId}
	class="flex h-full min-h-0 flex-1 flex-col"
	{onkeydown}
>
	<!-- svelte-ignore a11y_no_noninteractive_tabindex (a scroll region a keyboard user must be able to scroll) -->
	<div
		data-part="body"
		role={stop.needed ? 'region' : undefined}
		aria-labelledby={stop.needed ? titleId : undefined}
		tabindex={stop.needed ? 0 : undefined}
		{@attach stop.attach}
		class="focus-visible:ring-ring flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 outline-none focus-visible:ring-2 focus-visible:ring-inset"
	>
		<header class="flex items-start gap-3">
			{#if leading}<span class="shrink-0">{@render leading()}</span>{/if}
			<div class="min-w-0 flex-1">
				<h2
					id={titleId}
					bind:this={heading}
					tabindex="-1"
					class="h5 focus-visible:ring-ring truncate outline-none focus-visible:ring-2"
				>
					{@render title()}
				</h2>
				{#if meta}<div class="text-muted-foreground text-meta">{@render meta()}</div>{/if}
			</div>
			{#if badge}<div class="flex shrink-0 items-center gap-2">{@render badge()}</div>{/if}
		</header>
		{@render children()}
	</div>
	{#if footer}
		<div data-part="footer" class="border-border shrink-0 border-t px-4 py-3">
			<ActionFooter align="between" stack="none">{@render footer()}</ActionFooter>
			{#if footerNote}{@render footerNote()}{/if}
		</div>
	{/if}
</div>
