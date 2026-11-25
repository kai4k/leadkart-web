<!-- src/lib/components/ui/progress/Progress.svelte -->
<!--
	Progress — determinate / indeterminate progress bar.

	bits-ui Progress.Root sets the ARIA progressbar role + aria-valuemin
	/ aria-valuemax / aria-valuenow / data-state attributes. We render
	the visual track + indicator inside.

	Variants:
	  - primary (default) — brand purple fill, generic use.
	  - success           — green fill, "done/positive" semantics.
	  - warning           — orange fill, "attention" semantics.
	  - danger            — red fill, "over budget / overdue" semantics.

	  - meter             — the spec's Meter: a fat bar in a trough with a VISIBLE label and
	                        value above it (role="meter"), brand or app-colour fill. For
	                        quantities (stock, packing, targets), not for work in progress.

	Pass `label` for a screen-reader-only aria-label; for visible labels,
	wrap the Progress in a labelled container instead. The meter shows its own label
	and a value (`valueLabel`, default the percentage).
-->
<script lang="ts" module>
	import { cva, type VariantProps } from 'class-variance-authority';

	export const progressIndicatorVariants = cva(
		[
			'h-full rounded-full',
			'transition-[width] duration-[var(--duration-base)] ease-[var(--ease-out)]'
		],
		{
			variants: {
				variant: {
					primary: 'bg-primary-indicator',
					success: 'bg-success-indicator',
					warning: 'bg-warning-indicator',
					danger: 'bg-destructive-indicator',
					// the app's colour inside an app scope (`.app-<key>`), the brand's everywhere else
					meter: 'bg-[var(--app-accent,var(--color-primary-indicator))]'
				}
			},
			defaultVariants: { variant: 'primary' }
		}
	);

	export type ProgressVariants = VariantProps<typeof progressIndicatorVariants>;
</script>

<script lang="ts">
	import { Meter, Progress as BitsProgress } from 'bits-ui';
	import { cn } from '#lib/utils/cn.ts';

	type Props = {
		value?: number | null;
		max?: number;
		min?: number;
		variant?: NonNullable<ProgressVariants['variant']>;
		label?: string;
		/** Meter only: the text beside the label. Defaults to the percentage. */
		valueLabel?: string;
		class?: string;
	};

	let {
		value = 0,
		max = 100,
		min = 0,
		variant = 'primary',
		label,
		valueLabel,
		class: className = ''
	}: Props = $props();

	const labelId = $props.id();
	const pct = $derived(
		value === null || value === undefined ? null : ((value - min) / (max - min)) * 100
	);
	const fill = $derived(Math.min(100, Math.max(0, pct ?? 0)));
</script>

{#if variant === 'meter'}
	<div class={cn('stack stack-tight w-full', className)}>
		<div class="body-sm flex items-baseline justify-between gap-2">
			<span id={labelId} class="text-foreground font-medium">{label}</span>
			<span class="text-muted-foreground tabular-nums">{valueLabel ?? `${Math.round(fill)}%`}</span>
		</div>
		<Meter.Root
			value={value ?? 0}
			{max}
			{min}
			aria-labelledby={labelId}
			class="material-trough h-3 w-full overflow-hidden rounded-full"
		>
			<div class={cn(progressIndicatorVariants({ variant }))} style:width="{fill}%"></div>
		</Meter.Root>
	</div>
{:else}
	<BitsProgress.Root
		{value}
		{max}
		{min}
		aria-label={label}
		class={cn('bg-muted relative h-2 w-full overflow-hidden rounded-full', className)}
	>
		{#if pct === null}
			<!-- Indeterminate state — animated sliver crossing the track. -->
			<div
				class={cn(
					progressIndicatorVariants({ variant }),
					'animate-pulse-soft absolute inset-y-0 w-1/3'
				)}
			></div>
		{:else}
			<div class={cn(progressIndicatorVariants({ variant }))} style:width="{fill}%"></div>
		{/if}
	</BitsProgress.Root>
{/if}
