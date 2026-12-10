<script lang="ts" module>
	import { cva, type VariantProps } from 'class-variance-authority';
	import { segmentedTrack } from '#lib/components/ui/segmented/segmented.ts';

	export const tabsListVariants = cva(
		'group/tabs-list inline-flex w-fit items-center justify-center text-muted-foreground group-data-vertical/tabs:h-fit group-data-vertical/tabs:flex-col',
		{
			variants: {
				variant: {
					// the tray; the active trigger is the clay thumb (tabs-trigger)
					segmented: `${segmentedTrack} group-data-horizontal/tabs:h-10`,
					line: 'gap-1 rounded-none bg-transparent p-[0.1875rem] group-data-horizontal/tabs:h-8'
				}
			},
			defaultVariants: {
				variant: 'segmented'
			}
		}
	);

	export type TabsListVariant = VariantProps<typeof tabsListVariants>['variant'];
</script>

<script lang="ts">
	import { Tabs as TabsPrimitive } from 'bits-ui';
	import { cn } from '#lib/utils/cn.ts';

	let {
		ref = $bindable(null),
		variant = 'segmented',
		class: className,
		...restProps
	}: TabsPrimitive.ListProps & {
		variant?: TabsListVariant;
	} = $props();
</script>

<TabsPrimitive.List
	bind:ref
	data-slot="tabs-list"
	data-variant={variant}
	class={cn(tabsListVariants({ variant }), className)}
	{...restProps}
/>
