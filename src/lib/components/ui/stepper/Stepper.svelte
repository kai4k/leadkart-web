<script lang="ts">
	/**
	 * Stepper — horizontal step indicator.
	 *
	 * Renders an `<ol>` with role="list" of step indicators connected by
	 * line segments. Each child is a StepperStep handling its own state.
	 *
	 * `variant="stones"` is the spec's StageStones: each step is a clay stone (current = brand, done =
	 * success). Give the root `onselect` and every step with a `stepKey` is a button, so the stones can
	 * double as a filter (an order list by stage).
	 *
	 * Industry refs: Stripe Checkout wizard, Material 3 Stepper, GitHub
	 * onboarding flow, GOV.UK task list.
	 */
	import type { Snippet } from 'svelte';
	import { cn } from '#lib/utils/cn.ts';
	import { setStepperContext, type StepperVariant } from './stepper-context.ts';

	type Props = {
		ariaLabel?: string;
		variant?: StepperVariant;
		/** Stones only: called with the step's `stepKey` when its stone is pressed. */
		onselect?: (stepKey: string) => void;
		class?: string;
		children: Snippet;
	};

	let {
		ariaLabel = 'Progress',
		variant = 'line',
		onselect,
		class: className = '',
		children
	}: Props = $props();

	setStepperContext({
		get variant() {
			return variant;
		},
		get onselect() {
			return onselect;
		}
	});
</script>

<ol class={cn('flex w-full items-start justify-between gap-2', className)} aria-label={ariaLabel}>
	{@render children()}
</ol>
