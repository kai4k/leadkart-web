<script lang="ts" module>
	export type StepperState = 'pending' | 'current' | 'complete' | 'error';
</script>

<script lang="ts">
	import { Check, AlertTriangle } from '#lib/icons/index.ts';
	import { cn } from '#lib/utils/cn.ts';
	import { getStepperContext } from './stepper-context.ts';

	type Props = {
		index: number;
		label: string;
		state: StepperState;
		optional?: boolean;
		/** Stones with an `onselect` on the root: the key the root's `onselect` is called with. */
		stepKey?: string;
		/** Stones used as a filter: whether this one is the active filter (`aria-pressed`). Omit when they are not a filter. */
		selected?: boolean;
		/** Whether this step is the last — suppresses the connector line. */
		last?: boolean;
		class?: string;
	};

	let {
		index,
		label,
		state,
		optional = false,
		stepKey,
		selected,
		last = false,
		class: className = ''
	}: Props = $props();

	const ctx = getStepperContext();
	const stones = $derived(ctx.variant === 'stones');
	const select = $derived(stones && stepKey !== undefined ? ctx.onselect : undefined);

	// the clay body of a stone: the shadow is the token, not a re-drawn one (a `material-*` utility would also
	// set a fill that fights the state colour)
	const STONE =
		'border-(--solid-edge) shadow-(--shadow-clay-sm) motion-safe:transition-transform motion-safe:duration-(--duration-fast)';

	const STONE_FILL: Record<StepperState, string> = {
		complete: `${STONE} bg-success text-success-foreground`,
		current: `${STONE} bg-primary text-primary-foreground`,
		error: `${STONE} bg-destructive text-destructive-foreground`,
		pending: `${STONE} bg-card text-muted-foreground`
	};
	const DOT_FILL: Record<StepperState, string> = {
		complete: 'bg-primary text-primary-foreground border-primary-indicator',
		current: 'bg-primary-soft text-primary-text border-primary-indicator',
		error: 'bg-destructive-soft text-destructive border-destructive',
		pending: 'bg-muted text-muted-foreground border-border'
	};
	const LABEL: Record<StepperState, string> = {
		current: 'text-foreground font-semibold',
		complete: 'text-foreground',
		error: 'text-destructive font-medium',
		pending: 'text-muted-foreground'
	};

	const indicatorClass = $derived((stones ? STONE_FILL : DOT_FILL)[state]);
	const labelClass = $derived(LABEL[state]);
	// Connector segment painted on the inline-end side of this step; shows progress.
	const connectorClass = $derived(
		state === 'complete' ? (stones ? 'bg-success-indicator' : 'bg-primary-indicator') : 'bg-border'
	);
</script>

{#snippet face()}
	<span
		class={cn(
			'relative z-[1] inline-flex h-8 w-8 items-center justify-center rounded-full',
			stones ? 'border' : 'border-2',
			'caption font-semibold tabular-nums',
			select && 'motion-safe:group-hover/stone:-translate-y-(--lift)',
			indicatorClass
		)}
	>
		{#if state === 'complete'}
			<Check class="size-(--icon-sm)" aria-hidden="true" />
		{:else if state === 'error'}
			<AlertTriangle class="size-(--icon-sm)" aria-hidden="true" />
		{:else}
			{index}
		{/if}
	</span>

	<div class="stack stack-tight mt-2 max-w-full text-center">
		<span class={cn('body-sm truncate-1', labelClass)}>{label}</span>
		{#if optional}
			<span class="caption text-subtle-foreground">Optional</span>
		{/if}
	</div>
{/snippet}

<li
	class={cn('relative flex flex-1 flex-col items-center', className)}
	aria-current={!select && state === 'current' ? 'step' : undefined}
>
	{#if !last}
		<span
			class={cn(
				'absolute start-[calc(50%+1rem)] end-[calc(-50%+1rem)] top-4 h-0.5',
				connectorClass
			)}
			aria-hidden="true"
		></span>
	{/if}

	{#if select && stepKey !== undefined}
		<button
			type="button"
			class="group/stone focus-visible:ring-ring rounded-control focus-visible:ring-offset-background flex max-w-full flex-col items-center outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
			aria-current={state === 'current' ? 'step' : undefined}
			aria-pressed={selected}
			onclick={() => select(stepKey)}
		>
			{@render face()}
		</button>
	{:else}
		{@render face()}
	{/if}
</li>
