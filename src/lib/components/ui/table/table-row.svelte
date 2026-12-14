<script lang="ts">
	import { cn, type WithElementRef } from '#lib/utils/cn.ts';
	import type { HTMLAttributes } from 'svelte/elements';

	let {
		ref = $bindable(null),
		class: className,
		children,
		...restProps
	}: WithElementRef<HTMLAttributes<HTMLTableRowElement>> = $props();
</script>

<tr
	bind:this={ref}
	data-slot="table-row"
	class={cn(
		'hover:bg-row-hover data-[state=selected]:bg-muted has-aria-expanded:bg-muted border-b transition-colors data-[state=selected]:[box-shadow:inset_0.1875rem_0_0_0_var(--ring)] rtl:data-[state=selected]:[box-shadow:inset_-0.1875rem_0_0_0_var(--ring)]',
		className
	)}
	{...restProps}
>
	{@render children?.()}
</tr>
