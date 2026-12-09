<script lang="ts" generics="Row">
	/**
	 * Done: the commit, chunk after chunk, then what it did (created, joined from another company, left out, not
	 * imported). A stopped import (a chunk Go refused or answered with a failure) says at which chunk and why, and goes
	 * on only through a re-check; a lost connection offers the same chunk again. The rows not imported download as a
	 * CSV to fix and import again; the page's own links follow.
	 */
	import type { Snippet } from 'svelte';
	import { describeError } from '#lib/api/errors.ts';
	import ActionFooter from '#lib/components/form/ActionFooter.svelte';
	import { Alert, Button, Progress, StatCard } from '#lib/components/ui/index.ts';
	import { Ban, UserCheck, UserPlus, XCircle } from '#lib/icons/index.ts';
	import { saveFile } from '#lib/utils/save-file.ts';
	import { formatCount } from '#lib/utils/format.ts';
	import type { ImportDraft } from '../draft.svelte.ts';
	import type { Runner } from '../runner.svelte.ts';
	import { doneSummary, notImportedCsv, notImportedFileName, stoppedText } from '../view-models.ts';

	type Props = {
		draft: ImportDraft<Row>;
		runner: Runner;
		afterLinks?: Snippet<[{ importId: string }]>;
		onRetry: () => void;
		onRecheck: () => void;
		onCancel: () => void;
		onRestart: () => void;
	};
	let { draft, runner, afterLinks, onRetry, onRecheck, onCancel, onRestart }: Props = $props();

	const REFUSED = 'A row in it needs a fix.';

	// while stopped, only the chunk that stopped the run is not imported: the rows after it go on after the re-check
	const summary = $derived(
		doneSummary(draft, runner.state === 'stopped' ? runner.refused : undefined)
	);
	const notImported = $derived(summary.skipped + summary.failed);
	const sending = $derived(runner.state === 'sending');
	// the chunk being sent, or the one that stopped the run: the chunks before it were imported
	const chunk = $derived(runner.sent.chunks + 1);
	const cards = $derived([
		{ label: 'Created', value: summary.created, icon: UserPlus },
		{ label: 'Joined from another company', value: summary.joined, icon: UserCheck },
		{ label: 'Left out', value: summary.skipped, icon: Ban },
		{ label: 'Not imported', value: summary.failed, icon: XCircle }
	]);

	function download(): void {
		const csv = new Blob([notImportedCsv(draft)], { type: 'text/csv;charset=utf-8' });
		saveFile(csv, notImportedFileName(draft.fileName));
	}
</script>

<div class="flex min-h-0 flex-1 flex-col gap-(--space-fit-md)">
	<div class="stack min-h-0 flex-1 overflow-y-auto">
		{#if sending}
			<Progress
				variant="meter"
				label="Importing…"
				valueLabel="chunk {formatCount(chunk)} of {formatCount(runner.sent.of)}"
				value={runner.sent.chunks}
				max={runner.sent.of}
			/>
		{:else}
			{#if runner.state === 'stopped'}
				<Alert variant="tray" tone="danger">
					{stoppedText(
						chunk,
						runner.failure === undefined ? REFUSED : describeError(runner.failure)
					)}
				</Alert>
			{:else if runner.state === 'offline'}
				<Alert variant="tray" tone="warning">Connection lost while importing.</Alert>
			{/if}
			<div class="grid gap-(--space-fit-sm) sm:grid-cols-2 xl:grid-cols-4">
				{#each cards as card (card.label)}
					<StatCard
						label={card.label}
						value={formatCount(card.value)}
						timeframe="This import"
						icon={card.icon}
					/>
				{/each}
			</div>
			{#if runner.state === 'done'}
				{@render afterLinks?.({ importId: draft.importId })}
			{/if}
		{/if}
	</div>

	<ActionFooter>
		{#if runner.state === 'done'}
			<Button variant="ghost" onclick={onRestart}>Import another file</Button>
		{:else}
			<!-- locked while a chunk is out or unanswered: Go may still write it -->
			<Button variant="ghost" disabled={sending || runner.state === 'offline'} onclick={onCancel}>
				Cancel import
			</Button>
		{/if}
		<!-- the file of rows not imported is final only once the run is done -->
		{#if runner.state === 'done' && notImported > 0}
			<Button variant="secondary" onclick={download}>Download rows not imported</Button>
		{/if}
		{#if runner.state === 'stopped'}
			<Button onclick={onRecheck}>Re-check and continue</Button>
		{:else if runner.state === 'offline'}
			<Button onclick={onRetry}>Try again</Button>
		{/if}
	</ActionFooter>
</div>
