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

	const indicatorClass = $derived.by(() => {
		if (stones) {
			switch (state) {
				case 'complete':
					return `${STONE} bg-success text-success-foreground`;
				case 'current':
					return `${STONE} bg-primary text-primary-foreground`;
				case 'error':
					return `${STONE} bg-destructive text-destructive-foreground`;
				case 'pending':
				default:
					return `${STONE} bg-card text-muted-foreground`;
			}
		}
		switch (state) {
			case 'complete':
				return 'bg-primary text-primary-foreground border-primary-indicator';
			case 'current':
				return 'bg-primary-soft text-primary-text border-primary-indicator';
			case 'error':
				return 'bg-destructive-soft text-destructive border-destructive';
			case 'pending':
			default:
				return 'bg-muted text-muted-foreground border-border';
		}
	});

	const labelClass = $derived.by(() => {
		switch (state) {
			case 'current':
				return 'text-foreground font-semibold';
			case 'complete':
				return 'text-foreground';
			case 'error':
				return 'text-destructive font-medium';
			case 'pending':
			default:
				return 'text-muted-foreground';
		}
	});

	const connectorClass = $derived.by(() => {
		// Connector segment painted to the right of this step; shows progress.
		if (state === 'complete') return stones ? 'bg-success-indicator' : 'bg-primary-indicator';
		return 'bg-border';
	});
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
			<Check size={16} aria-hidden="true" />
		{:else if state === 'error'}
			<AlertTriangle size={16} aria-hidden="true" />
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
	aria-current={state === 'current' ? 'step' : undefined}
>
	{#if !last}
		<span
			class={cn(
				'absolute top-4 right-[calc(-50%+1rem)] left-[calc(50%+1rem)] h-0.5',
				connectorClass
			)}
			aria-hidden="true"
		></span>
	{/if}

	{#if select && stepKey !== undefined}
		<button
			type="button"
			class="group/stone focus-visible:ring-ring flex max-w-full flex-col items-center rounded-control outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
			onclick={() => select(stepKey)}
		>
			{@render face()}
		</button>
	{:else}
		{@render face()}
	{/if}
</li>
