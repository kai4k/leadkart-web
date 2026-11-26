<script lang="ts">
	import { Switch as SwitchPrimitive } from 'bits-ui';
	import { cn, type WithoutChildrenOrChild } from '#lib/utils/cn.ts';

	let {
		ref = $bindable(null),
		class: className,
		checked = $bindable(false),
		size = 'default',
		...restProps
	}: WithoutChildrenOrChild<SwitchPrimitive.RootProps> & {
		size?: 'sm' | 'default';
	} = $props();
</script>

<SwitchPrimitive.Root
	bind:ref
	bind:checked
	data-slot="switch"
	data-size={size}
	class={cn(
		'material-trough data-checked:shadow-none data-checked:bg-primary-indicator data-checked:border-primary-indicator focus-visible:border-focus focus-visible:ring-focus aria-invalid:border-destructive shrink-0 rounded-full focus-visible:ring-3 group-has-[:focus-visible]/field-label:ring-0 data-[size=default]:h-6 data-[size=default]:w-11 data-[size=sm]:h-5 data-[size=sm]:w-9 peer group/switch relative inline-flex items-center transition-all outline-none after:absolute after:-inset-x-3 after:-inset-y-2 data-disabled:cursor-not-allowed data-disabled:opacity-50 disabled:cursor-not-allowed disabled:opacity-50',
		className
	)}
	{...restProps}
>
	<SwitchPrimitive.Thumb
		data-slot="switch-thumb"
		class={cn(
			'material-clay-sm data-checked:bg-primary-indicator-foreground rounded-full group-data-[size=default]/switch:size-5 group-data-[size=sm]/switch:size-4 data-checked:translate-x-full data-unchecked:translate-x-0.5 pointer-events-none block ring-0 transition-transform',
			// the thumb clears the track by 2px inline (at rest and at the end) and 1px block (h-6 track, 2px of border,
			// 20px thumb); mirrored in RTL
			'rtl:data-checked:-translate-x-full rtl:data-unchecked:-translate-x-0.5'
		)}
	/>
</SwitchPrimitive.Root>
