<script lang="ts" generics="Row">
	/**
	 * One import, from the file to Done: its draft, its dry-run checker and its commit runner, made once for this
	 * import (the wizard keys a new flow for the next one). The page header and its back link, the step stones, the
	 * step on screen, and the one question every step may ask (Cancel import). Leaving with a draft that is not done
	 * asks first.
	 *
	 * The flow is the page's fit container (`data-app-fit`): one sheet whose step body scrolls inside itself (on
	 * Review, only the table scrolls), so from the screen-fit floor (1280 x 768) up the page never does; below it, and on
	 * a phone (`phone-natural`), the sheet takes its natural height and the screen scrolls.
	 */
	import { untrack, type Snippet } from 'svelte';
	import { BackLink } from '#lib/components/data/index.ts';
	import { ConfirmDialog, Stepper, type StepperState } from '#lib/components/ui/index.ts';
	import { useLeaveGuard } from '#lib/hooks/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import { createChecker } from '../checker.svelte.ts';
	import { createImportDraft } from '../draft.svelte.ts';
	import { createRunner } from '../runner.svelte.ts';
	import type { ImportKind } from '../types.ts';
	import ColumnsStep from './ColumnsStep.svelte';
	import DoneStep from './DoneStep.svelte';
	import ReviewStep from './ReviewStep.svelte';
	import UploadStep from './UploadStep.svelte';
	import ValuesStep from './ValuesStep.svelte';

	type Props = {
		kind: ImportKind<Row>;
		back: { href: string; label: string };
		onDone?: (importId: string) => void;
		afterLinks?: Snippet<[{ importId: string }]>;
		/** The page header's actions. */
		actions?: Snippet;
		/** Start another import (a fresh flow). */
		onRestart: () => void;
		/** This flow was started by the person from a former one (focus goes to the file). */
		restarted?: boolean;
	};
	let { kind, back, onDone, afterLinks, actions, onRestart, restarted = false }: Props = $props();

	const STEPS = [
		{ key: 'upload', label: 'Upload' },
		{ key: 'columns', label: 'Columns' },
		{ key: 'values', label: 'Values' },
		{ key: 'review', label: 'Review' },
		{ key: 'done', label: 'Done' }
	] as const;

	// one import: the flow is keyed, so the kind it starts with is the kind of this import
	const draft = createImportDraft(untrack(() => kind));
	const checker = createChecker(draft);
	const runner = createRunner(draft, checker);
	useLeaveGuard(() => draft.hasDraft && runner.state !== 'done');

	const current = $derived(STEPS.findIndex((step) => step.key === draft.step));
	const stateOf = (index: number): StepperState =>
		index < current ? 'complete' : index === current ? 'current' : 'pending';

	let discarding = $state(false);

	/** Go's verdict on every row; a failed dry run is kept in `checker.failure` (Review says why). */
	function check(): void {
		checker.checkAll().catch(() => {});
	}
	/** The next step; Review opens with every row checked. */
	function next(): void {
		draft.next();
		if (draft.step === 'review') check();
	}
	async function load(file: File): Promise<void> {
		await draft.load(file);
		if (draft.step === 'review') check();
	}
	/** A run of the runner (Approve, Try again); a run that ends done tells the page. */
	async function send(run: () => Promise<void>): Promise<void> {
		await run();
		if (runner.state === 'done') onDone?.(draft.importId);
	}
</script>

<!-- the header's actions (another kind's import) are offered before a file is in: the steps after keep the room -->
<PageHeader title="Import {kind.title}" actions={draft.step === 'upload' ? actions : undefined}>
	{#snippet leading()}<BackLink href={back.href} label={back.label} />{/snippet}
</PageHeader>

<div data-app-fit="phone-natural">
	<section
		aria-label="Import {kind.title}"
		class="material-sheet rounded-sheet flex min-h-0 flex-col gap-(--space-fit-md) overflow-hidden p-(--space-fit-md)"
	>
		<Stepper.Root variant="stones" ariaLabel="Import steps" class="shrink-0">
			{#each STEPS as step, i (step.key)}
				<Stepper.Step
					index={i + 1}
					label={step.label}
					state={stateOf(i)}
					last={i === STEPS.length - 1}
				/>
			{/each}
		</Stepper.Root>

		{#if draft.step === 'upload'}
			<UploadStep {draft} {load} onNext={next} focusFile={restarted} />
		{:else if draft.step === 'columns'}
			<ColumnsStep {draft} onNext={next} />
		{:else if draft.step === 'values'}
			<ValuesStep {draft} onNext={next} />
		{:else if draft.step === 'review'}
			<ReviewStep
				{draft}
				{checker}
				onCheck={check}
				onApprove={() => send(runner.approve)}
				onCancel={() => (discarding = true)}
			/>
		{:else}
			<DoneStep
				{draft}
				{runner}
				{afterLinks}
				onRetry={() => send(runner.retry)}
				onRecheck={() => runner.recheckAndContinue().catch(() => {})}
				onCancel={() => (discarding = true)}
				{onRestart}
			/>
		{/if}
	</section>
</div>

<ConfirmDialog
	bind:open={discarding}
	title="Discard this import?"
	description={draft.counts.created + draft.counts.held === 0
		? 'Nothing has been saved.'
		: 'Rows already imported stay imported.'}
	confirmLabel="Discard"
	cancelLabel="Keep importing"
	variant="danger"
	onConfirm={() => {
		discarding = false;
		onRestart();
	}}
/>
