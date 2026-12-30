<script lang="ts" generics="Row">
	/**
	 * Done: the commit, chunk after chunk, then what it did: a strict kind's created, left out and not imported; a per-row
	 * kind's four states (created, incomplete, already there, to fix), with the Import inbox its rows to fix wait in and
	 * "Complete your data" for the incomplete records. A stopped import (a chunk Go refused or answered with a failure)
	 * says at which chunk and why, and goes on only through a re-check; a lost connection offers the same chunk again.
	 * The rows not imported download as a CSV to fix and import again; the page's own links follow.
	 */
	import type { Snippet } from 'svelte';
	import { describeError } from '#lib/api/api-errors.ts';
	import ActionFooter from '#lib/components/form/ActionFooter.svelte';
	import { Alert, Button, Progress, StatCard } from '#lib/components/ui/index.ts';
	import {
		AlertCircle,
		Ban,
		CircleCheck,
		Copy,
		Inbox,
		UserPlus,
		XCircle,
		type LucideIcon
	} from '#lib/icons/index.ts';
	import { saveFile } from '#lib/utils/save-file.ts';
	import { formatCount } from '#lib/utils/format.ts';
	import type { ImportDraft } from '../draft.svelte.ts';
	import type { Runner } from '../runner.svelte.ts';
	import { heldLinks } from '../workbook/workbook-pages.ts';
	import {
		doneCards,
		doneSummary,
		notImportedCsv,
		notImportedFileName,
		rowsLeftText,
		stoppedText,
		type DoneSummary
	} from '../view-models.ts';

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
	/** Each card's icon, by the kind's landing (a strict kind's created are people: the team). */
	const ICONS: Record<'strict' | 'perRow', Partial<Record<keyof DoneSummary, LucideIcon>>> = {
		strict: { created: UserPlus, skipped: Ban, failed: XCircle },
		perRow: { created: CircleCheck, incomplete: AlertCircle, alreadyThere: Copy, toFix: Inbox }
	};
	const perRow = $derived(draft.kind.perRow);

	// while stopped, only the chunk that stopped the run is not imported: the rows after it go on after the re-check
	const summary = $derived(
		doneSummary(draft, runner.state === 'stopped' ? runner.refused : undefined)
	);
	const notImported = $derived(summary.skipped + summary.failed);
	const sending = $derived(runner.state === 'sending');
	// the chunk being sent, or the one that stopped the run: the chunks before it were imported
	const chunk = $derived(runner.sent.chunks + 1);
	const cards = $derived(doneCards(draft.kind, summary));
	const icons = $derived(ICONS[perRow ? 'perRow' : 'strict']);
	// a per-row kind's cards are the four states: the rows left out or never sent are said in a line
	const rowsLeft = $derived(perRow ? rowsLeftText(summary) : '');
	// each app's Import inbox that holds rows to fix (a sheet's kinds belong to different apps), then Complete your data
	const links = $derived(perRow ? heldLinks(runner.held, summary.incomplete > 0) : []);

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
				valueLabel="part {formatCount(chunk)} of {formatCount(runner.sent.of)}"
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
			<div
				class={perRow
					? 'grid gap-(--space-fit-sm) sm:grid-cols-2 lg:grid-cols-4'
					: 'grid gap-(--space-fit-sm) sm:grid-cols-3'}
			>
				{#each cards as card (card.key)}
					<StatCard
						label={card.label}
						value={formatCount(card.value)}
						timeframe="This import"
						icon={icons[card.key]}
					/>
				{/each}
			</div>
			{#if rowsLeft}<p class="body-sm text-muted-foreground">{rowsLeft}</p>{/if}
			{#if runner.state === 'done'}
				{#if links.length > 0}
					<div class="flex flex-wrap gap-(--space-fit-sm)">
						{#each links as link (link.href)}
							<Button variant="secondary" href={link.href}>{link.label}</Button>
						{/each}
					</div>
				{/if}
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
