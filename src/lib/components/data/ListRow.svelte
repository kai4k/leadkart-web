<script lang="ts">
	/**
	 * ListRow: one row of a list (orders, leads, people, dues, the dispatch queue): a leading avatar or pebble,
	 * the title and a sub-line, a meta line, an amount and a trailing action (spec 7.2). Names and amounts never
	 * drop out: the title keeps a width of its own and the amount never shrinks or wraps, so at 320 px it is the
	 * meta that gives way. With `href` the content is one link (an `onclick` beside it sees the click first: a
	 * pane selection's `linkClick` takes a plain one); with `onclick` alone one button; with neither it is plain. The trailing action is a SIBLING of that link or button (an action inside a link is invalid), so
	 * it is never part of the row's own hit area.
	 *
	 * In a selectable list (`ListPane` with `selection`) the row leads with a checkbox named "Select" and the row's
	 * title, and Space on the row toggles it without opening the record (Enter still opens).
	 */
	import type { Snippet } from 'svelte';
	import { _ } from 'svelte-i18n';
	import { Checkbox } from '#lib/components/ui/checkbox/index.ts';
	import { cn } from '#lib/utils/cn.ts';
	import { getRowNav, getRowSelection } from './row-selection';

	type Props = {
		leading?: Snippet;
		title: Snippet;
		sub?: Snippet;
		meta?: Snippet;
		amount?: Snippet;
		trailing?: Snippet;
		/** a resolved path: the row is a link */
		href?: string;
		/** the row is a button; with `href`, the link's click handler */
		onclick?: (event: MouseEvent) => void;
		/** the record this row names is the one open beside the list (`aria-current`, a tinted row) */
		current?: boolean;
		/**
		 * The title wraps to a second line before it is cut (a dashboard card in a narrow lane must show its key words and
		 * numbers whole); `all`, the sub-line does too (a line whose second half says what it means). Off, each keeps one
		 * line and truncates.
		 */
		wrap?: boolean | 'all';
		class?: string;
	};
	let {
		leading,
		title,
		sub,
		meta,
		amount,
		trailing,
		href,
		onclick,
		current = false,
		wrap = false,
		class: className
	}: Props = $props();

	const uid = $props.id();
	const rowSelection = getRowSelection();
	// in a ListPane: the pane's roving focus (j / k / x are its keys), one row the tab stop
	const rowNav = getRowNav();

	/** Space on a selectable row picks it (`x` is the pane's); the record opens with Enter or a click only. */
	function onkeydown(event: KeyboardEvent) {
		if (!rowSelection || event.key !== ' ' || event.ctrlKey || event.metaKey || event.altKey)
			return;
		event.preventDefault();
		rowSelection.toggle();
	}
	/** A button activates on Space at keyup: the pick above must not also open the record. */
	function onkeyup(event: KeyboardEvent) {
		if (rowSelection && event.key === ' ') event.preventDefault();
	}

	const clamp = 'line-clamp-2 break-words';
	// the block padding follows the screen height (Screen fit): 8 px from a ~1000 px tall screen, less below it
	const body =
		'rounded-control flex min-w-0 flex-1 items-center gap-3 px-3 py-(--space-fit-xs) text-start';
	// the row fills its pane, whose overflow clips an outset ring on the edges: the ring sits inside
	const interactive =
		'hover:bg-muted focus-visible:ring-ring cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-inset';
</script>

{#snippet content()}
	{#if leading}<span data-part="leading" class="shrink-0">{@render leading()}</span>{/if}
	<span class="flex min-w-[8ch] flex-1 flex-col">
		<span
			id="{uid}-title"
			data-part="title"
			class={cn('text-foreground min-w-[8ch] text-sm font-medium', wrap ? clamp : 'truncate')}
		>
			{@render title()}
		</span>
		{#if sub}
			<span
				data-part="sub"
				class={cn('text-muted-foreground text-meta', wrap === 'all' ? clamp : 'truncate')}
			>
				{@render sub()}
			</span>
		{/if}
	</span>
	{#if meta}
		<span data-part="meta" class="text-muted-foreground text-meta max-w-[40%] min-w-0 truncate">
			{@render meta()}
		</span>
	{/if}
	{#if amount}
		<span
			data-part="amount"
			class="text-foreground shrink-0 text-sm font-medium whitespace-nowrap tabular-nums"
		>
			{@render amount()}
		</span>
	{/if}
{/snippet}

<div
	data-slot="list-row"
	data-selected={rowSelection?.selected ? '' : undefined}
	class={cn('flex items-center', current && 'bg-muted', className)}
>
	{#if rowSelection}
		<span class="relative shrink-0 ps-3">
			<span id="{uid}-select" class="sr-only">{$_('list.select')}</span>
			<Checkbox
				checked={rowSelection.selected}
				onCheckedChange={() => rowSelection.toggle()}
				tabindex={rowNav ? -1 : undefined}
				aria-labelledby="{uid}-select {uid}-title"
			/>
		</span>
	{/if}
	<!-- eslint-disable svelte/no-navigation-without-resolve -- the caller passes a resolved path -->
	{#if href}
		<a
			{href}
			{onclick}
			{onkeydown}
			{onkeyup}
			tabindex={rowNav?.tabindex}
			onfocus={rowNav?.focused}
			{@attach rowNav?.attach}
			aria-current={current ? 'true' : undefined}
			class={cn(body, interactive)}
		>
			{@render content()}
		</a>
	{:else if onclick}
		<button
			type="button"
			{onclick}
			{onkeydown}
			{onkeyup}
			tabindex={rowNav?.tabindex}
			onfocus={rowNav?.focused}
			{@attach rowNav?.attach}
			aria-current={current ? 'true' : undefined}
			class={cn(body, interactive)}
		>
			{@render content()}
		</button>
	{:else}
		<div class={body}>{@render content()}</div>
	{/if}
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
	{#if trailing}<span data-part="trailing" class="shrink-0 pe-2">{@render trailing()}</span>{/if}
</div>
