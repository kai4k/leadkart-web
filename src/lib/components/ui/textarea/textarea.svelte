<script lang="ts">
	import { cn, type WithElementRef, type WithoutChildren } from '#lib/utils/cn.ts';
	import { fieldSurface } from '#lib/components/ui/field/field-surface.ts';
	import type { HTMLTextareaAttributes } from 'svelte/elements';

	let {
		ref = $bindable(null),
		value = $bindable(),
		class: className,
		'data-slot': dataSlot = 'textarea',
		...restProps
	}: WithoutChildren<WithElementRef<HTMLTextareaAttributes>> = $props();
</script>

<textarea
	bind:this={ref}
	data-slot={dataSlot}
	class={cn(fieldSurface, 'flex min-h-16 w-full px-4 py-2 text-base md:text-sm', className)}
	bind:value
	{...restProps}
></textarea>
