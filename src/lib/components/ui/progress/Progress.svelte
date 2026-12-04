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
	                        `layout="inline"`: label, bar and value on one line (a card's list
	                        of meters, as the reference's best sellers).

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
					// the app's colour inside an app scope (`.app-<key>`); `--app-accent` is always defined at
					// :root (the brand's), so there is no fallback to carry
					meter: 'bg-(--app-accent)'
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

	type Base = { value?: number | null; max?: number; min?: number; class?: string };
	/** A meter is named by its visible label (axe `aria-meter-name`), so the label is required for it. */
	type Props =
		| (Base & {
				variant: 'meter';
				label: string;
				/** The text beside the label. Defaults to the percentage. */
				valueLabel?: string;
				/**
				 * `stacked` (default): the label and value over the bar. `inline`: label, bar and value on one line,
				 * the list meter of a card (best sellers, ageing buckets); a long label gives way first.
				 */
				layout?: 'stacked' | 'inline';
		  })
		| (Base & {
				variant?: Exclude<NonNullable<ProgressVariants['variant']>, 'meter'>;
				label?: string;
				valueLabel?: undefined;
				layout?: undefined;
		  });

	let {
		value = 0,
		max = 100,
		min = 0,
		variant = 'primary',
		label,
		valueLabel,
		layout = 'stacked',
		class: className = ''
	}: Props = $props();

	const labelId = $props.id();
	const pct = $derived(
		value === null || value === undefined ? null : ((value - min) / (max - min)) * 100
	);
	const fill = $derived(Math.min(100, Math.max(0, pct ?? 0)));
</script>

{#snippet meterBar(extra: string)}
	<Meter.Root
		value={value ?? 0}
		{max}
		{min}
		aria-labelledby={labelId}
		class={cn(
			'material-trough h-3 overflow-hidden rounded-full [--trough:var(--meter-track)]',
			extra
		)}
	>
		<div class={cn(progressIndicatorVariants({ variant }))} style:width="{fill}%"></div>
	</Meter.Root>
{/snippet}

{#if variant === 'meter' && layout === 'inline'}
	<div data-meter-layout="inline" class={cn('body-sm flex w-full items-center gap-3', className)}>
		<span
			id={labelId}
			title={label}
			class="text-foreground line-clamp-2 w-[38%] max-w-[12rem] min-w-0 shrink-0 font-medium break-words"
		>
			{label}
		</span>
		{@render meterBar('min-w-8 flex-1')}
		<span class="text-muted-foreground shrink-0 tabular-nums">
			{valueLabel ?? `${Math.round(fill)}%`}
		</span>
	</div>
{:else if variant === 'meter'}
	<div data-meter-layout="stacked" class={cn('stack stack-tight w-full', className)}>
		<div class="body-sm flex items-baseline justify-between gap-2">
			<span id={labelId} class="text-foreground font-medium">{label}</span>
			<span class="text-muted-foreground tabular-nums">{valueLabel ?? `${Math.round(fill)}%`}</span>
		</div>
		{@render meterBar('w-full')}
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
