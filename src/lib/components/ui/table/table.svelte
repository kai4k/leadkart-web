<script lang="ts">
	import { cn, type WithElementRef } from '#lib/utils/cn.ts';
	import type { HTMLTableAttributes } from 'svelte/elements';
	import { createScrollFocusStop } from '#lib/hooks/use-scroll-focus-stop.svelte.ts';

	let {
		ref = $bindable(null),
		class: className,
		label,
		children,
		...restProps
	}: WithElementRef<HTMLTableAttributes> & {
		/** names the container while it scrolls sideways (the table's caption, as a rule) */
		label?: string;
	} = $props();

	// a table wider than its pane scrolls sideways: the container is then a named tab stop of its own
	const stop = createScrollFocusStop({ watchChildren: true });
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div
	data-slot="table-container"
	class="focus-visible:ring-ring relative w-full overflow-x-auto focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset"
	tabindex={stop.needed ? 0 : undefined}
	role={stop.needed ? 'region' : undefined}
	aria-label={stop.needed ? label : undefined}
	{@attach stop.attach}
>
	<table
		bind:this={ref}
		data-slot="table"
		class={cn('w-full caption-bottom text-sm', className)}
		{...restProps}
	>
		{@render children?.()}
	</table>
</div>
