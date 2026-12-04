<script lang="ts">
	import { RadioGroup as RadioGroupPrimitive } from 'bits-ui';
	import { Circle as CircleIcon } from '#lib/icons/index.ts';
	import { cn, type WithoutChildrenOrChild } from '#lib/utils/cn.ts';

	let {
		ref = $bindable(null),
		class: className,
		...restProps
	}: WithoutChildrenOrChild<RadioGroupPrimitive.ItemProps> = $props();
</script>

<RadioGroupPrimitive.Item
	bind:ref
	data-slot="radio-group-item"
	class={cn(
		'material-trough data-checked:bg-primary-indicator data-checked:text-primary-indicator-foreground data-checked:border-primary-indicator aria-invalid:aria-checked:border-primary-indicator aria-invalid:border-destructive focus-visible:border-focus focus-visible:ring-focus group-has-[:focus-visible]/field-label:data-checked:border-primary-indicator group/radio-group-item peer relative flex aspect-square size-4 shrink-0 rounded-full outline-none group-has-[:focus-visible]/field-label:ring-0 after:absolute after:-inset-x-3 after:-inset-y-2 focus-visible:ring-3 disabled:cursor-not-allowed disabled:opacity-50 data-checked:shadow-none',
		className
	)}
	{...restProps}
>
	{#snippet children({ checked })}
		<div data-slot="radio-group-indicator" class="flex size-4 items-center justify-center">
			{#if checked}
				<CircleIcon
					class="bg-primary-indicator-foreground absolute inset-0 m-auto size-2 rounded-full"
				/>
			{/if}
		</div>
	{/snippet}
</RadioGroupPrimitive.Item>
