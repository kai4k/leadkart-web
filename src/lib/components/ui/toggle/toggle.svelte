<script lang="ts" module>
	import { cva, type VariantProps } from 'class-variance-authority';
	import { segmentedItem, segmentedOnWhen } from '#lib/components/ui/segmented/segmented.ts';

	export const toggleVariants = cva(
		"hover:text-foreground focus-visible:border-ring focus-visible:ring-ring aria-invalid:border-destructive gap-1 rounded-lg text-sm font-medium transition-all [&_svg:not([class*='size-'])]:size-4 group/toggle inline-flex items-center justify-center whitespace-nowrap outline-none focus-visible:ring-[3px] disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
		{
			variants: {
				variant: {
					// the pressed and hover fills live HERE, not in the base: a `bg-muted` rule beside the segmented thumb's
					// clay would win on source order and turn the thumb grey (I-F1)
					default: 'bg-transparent hover:bg-muted aria-pressed:bg-muted data-[state=on]:bg-muted',
					outline:
						'border-field border bg-transparent hover:bg-muted aria-pressed:bg-muted data-[state=on]:bg-muted',
					// inside a tray (toggle-group variant="segmented"): the pressed item is the clay thumb
					segmented: `${segmentedItem} ${segmentedOnWhen.toggle} bg-transparent`
				},
				size: {
					default:
						'h-8 min-w-8 px-2.5 has-data-[icon=inline-end]:pe-2 has-data-[icon=inline-start]:ps-2',
					sm: "h-7 min-w-7 rounded-[min(var(--radius-md),12px)] px-2.5 text-[0.8rem] has-data-[icon=inline-end]:pe-1.5 has-data-[icon=inline-start]:ps-1.5 [&_svg:not([class*='size-'])]:size-3.5",
					lg: 'h-9 min-w-9 px-2.5 has-data-[icon=inline-end]:pe-2 has-data-[icon=inline-start]:ps-2'
				}
			},
			defaultVariants: {
				variant: 'default',
				size: 'default'
			}
		}
	);

	export type ToggleVariant = VariantProps<typeof toggleVariants>['variant'];
	export type ToggleSize = VariantProps<typeof toggleVariants>['size'];
	export type ToggleVariants = VariantProps<typeof toggleVariants>;
</script>

<script lang="ts">
	import { Toggle as TogglePrimitive } from 'bits-ui';
	import { cn } from '#lib/utils/cn.ts';

	let {
		ref = $bindable(null),
		pressed = $bindable(false),
		class: className,
		size = 'default',
		variant = 'default',
		...restProps
	}: TogglePrimitive.RootProps & {
		variant?: ToggleVariant;
		size?: ToggleSize;
	} = $props();
</script>

<TogglePrimitive.Root
	bind:ref
	bind:pressed
	data-slot="toggle"
	class={cn(toggleVariants({ variant, size }), className)}
	{...restProps}
/>
