<script lang="ts">
	import { Calendar as CalendarPrimitive } from 'bits-ui';
	import { cn } from '#lib/utils/cn.ts';

	let {
		ref = $bindable(null),
		class: className,
		children,
		...restProps
	}: CalendarPrimitive.HeaderProps = $props();
</script>

<CalendarPrimitive.Header
	bind:ref
	class={cn(
		'flex h-(--cell-size) w-full items-center justify-center gap-1.5 text-sm font-medium',
		className
	)}
	{...restProps}
>
	<!-- a `header` element would be a second banner landmark inside the popover -->
	{#snippet child({ props })}
		<div {...props}>{@render children?.()}</div>
	{/snippet}
</CalendarPrimitive.Header>
