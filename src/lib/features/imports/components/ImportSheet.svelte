<script lang="ts">
	/**
	 * The working sheet every import page is built on (one kind's wizard, a whole workbook): the page header with its
	 * back link, then one sheet holding the step stones and the step on screen.
	 *
	 * The sheet is the page's fit container (`data-app-fit`): its step body scrolls inside itself (on Review, only the
	 * table scrolls), so from the screen-fit floor (1280 x 768) up the page never does; below it, and on a phone
	 * (`phone-natural`), the sheet takes its natural height and the screen scrolls.
	 */
	import type { Snippet } from 'svelte';
	import { BackLink } from '#lib/components/data/index.ts';
	import { Stepper, type StepperState } from '#lib/components/ui/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';

	type Props = {
		title: string;
		back: { href: string; label: string };
		/** The page header's actions. */
		actions?: Snippet;
		steps: ReadonlyArray<{ key: string; label: string }>;
		/** The step on screen, by its place in `steps`. */
		current: number;
		children: Snippet;
	};
	let { title, back, actions, steps, current, children }: Props = $props();

	const stateOf = (index: number): StepperState =>
		index < current ? 'complete' : index === current ? 'current' : 'pending';
</script>

<PageHeader {title} {actions}>
	{#snippet leading()}<BackLink href={back.href} label={back.label} />{/snippet}
</PageHeader>

<div data-app-fit="phone-natural">
	<section
		aria-label={title}
		class="material-sheet rounded-sheet flex min-h-0 flex-col gap-(--space-fit-md) overflow-hidden p-(--space-fit-md)"
	>
		<Stepper.Root variant="stones" ariaLabel="Import steps" class="shrink-0">
			{#each steps as step, i (step.key)}
				<Stepper.Step
					index={i + 1}
					label={step.label}
					state={stateOf(i)}
					last={i === steps.length - 1}
				/>
			{/each}
		</Stepper.Root>

		{@render children()}
	</section>
</div>
