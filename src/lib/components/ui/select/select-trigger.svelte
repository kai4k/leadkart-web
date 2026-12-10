<script lang="ts">
	import { Select as SelectPrimitive } from 'bits-ui';
	import { ChevronDown as ChevronDownIcon } from '#lib/icons/index.ts';
	import { fieldSurface } from '#lib/components/ui/field/field-surface.ts';
	import { cn, type WithoutChild } from '#lib/utils/cn.ts';

	let {
		ref = $bindable(null),
		class: className,
		children,
		size = 'default',
		...restProps
	}: WithoutChild<SelectPrimitive.TriggerProps> & {
		size?: 'sm' | 'default';
	} = $props();
</script>

<SelectPrimitive.Trigger
	bind:ref
	data-slot="select-trigger"
	data-size={size}
	class={cn(
		fieldSurface,
		"data-placeholder:text-muted-foreground flex w-fit items-center justify-between gap-1.5 rounded-lg py-2 ps-2.5 pe-2 text-sm whitespace-nowrap outline-none select-none disabled:cursor-not-allowed disabled:opacity-50 data-[size=default]:h-8 data-[size=sm]:h-7 data-[size=sm]:rounded-[min(var(--radius-md),0.625rem)] *:data-[slot=select-value]:line-clamp-1 *:data-[slot=select-value]:flex *:data-[slot=select-value]:flex *:data-[slot=select-value]:items-center *:data-[slot=select-value]:gap-1.5 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
		className
	)}
	{...restProps}
>
	{@render children?.()}
	<ChevronDownIcon class="text-muted-foreground pointer-events-none size-4" />
</SelectPrimitive.Trigger>
