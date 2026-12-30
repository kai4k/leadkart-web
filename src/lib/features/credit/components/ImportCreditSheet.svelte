<script lang="ts">
	/**
	 * Apply an import's credits oldest first for every party, in one confirmed run. The preview shows what would be set
	 * against what (nothing is written reading it); Apply confirms exactly that fingerprint, and the run goes on by itself
	 * through every follow-up Go asks for, saying how many parties are done, with Stop. The end says what was applied and
	 * names the parties skipped: "changed since the preview" (also what a lost answer's retry lists for parties it already
	 * wrote) or "could not be applied". A stopped or failed run, or any skipped party, offers a fresh preview.
	 */
	import { untrack } from 'svelte';
	import { z } from 'zod';
	import FormSheet from '#lib/components/form/FormSheet.svelte';
	import { Alert, Button, Progress } from '#lib/components/ui/index.ts';
	import { describeError, ValidationError } from '#lib/api/api-errors.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { formatCount, formatMoney, plural } from '#lib/utils/format.ts';
	import { createImportCreditRun } from '../import-credit.svelte.ts';
	import { applyImportCreditsMutation } from '../queries';
	import { CREDIT_SIDES } from '../credit-sides';
	import type { ImportCreditSheetProps } from '../lazy';

	let {
		side: sideProp,
		importId,
		open = $bindable(false),
		onOpenChange,
		preview,
		onBusy
	}: ImportCreditSheetProps = $props();

	// a sheet of one side for its whole life
	const side = untrack(() => sideProp);
	const party = CREDIT_SIDES[side].party;
	const parties = (n: number) => plural(n, party, `${party}s`);
	const apply = applyImportCreditsMutation(side);
	useResetOnChange(() => open, apply);
	const run = createImportCreditRun({
		apply: (fingerprint, commandId) => apply.mutateAsync({ importId, fingerprint, commandId })
	});

	const SHOWN = 50;
	let all = $state(false);
	const data = $derived(preview.data);
	const shown = $derived(data ? (all ? data.parties : data.parties.slice(0, SHOWN)) : []);
	const empty = $derived(data !== undefined && data.parties.length === 0);

	const REASON = {
		changed: 'Already applied or changed since the preview',
		failed: 'Could not be applied'
	} as const;

	/** What the run ended as, for the summary. */
	interface Ended {
		state: 'done' | 'stopped' | 'failed';
		applied: number;
		amountPaise: number;
		skipped: typeof run.skipped;
		remaining: number;
		cause: unknown;
	}
</script>

<FormSheet
	bind:open
	{onOpenChange}
	size="lg"
	title="Apply credits oldest first"
	description="Each {party}'s credits from this import are set against the bills of the same import, oldest first."
	submitLabel={data ? `Apply to ${parties(data.totals.parties)}` : 'Apply'}
	schema={z.object({})}
	initial={() => ({})}
	closeOnSuccess={false}
	formId="import-credit-form"
	validateOn="blur"
	onSubmit={async (): Promise<Ended | never> => {
		// the button is there once the preview is read; a press before it has nothing to confirm
		if (!data) throw new ValidationError({}, 422);
		onBusy?.(true);
		try {
			await run.start(data.fingerprint, data.totals.parties);
		} finally {
			onBusy?.(false);
		}
		if (run.state === 'refused') {
			// Go no longer proposes what the person saw: read it again and say why
			await preview.refetch();
			const refusal = run.error;
			run.reset();
			throw refusal;
		}
		const state = run.state as Ended['state'];
		return {
			state,
			applied: run.applied,
			amountPaise: run.amountPaise,
			skipped: run.skipped,
			remaining: run.remaining,
			cause: run.error
		};
	}}
	errorLines={{ 404: 'This import was not found.' }}
>
	{#snippet fields()}
		{#if run.state === 'running'}
			<Progress
				variant="meter"
				label="Applying credits"
				valueLabel="{formatCount(run.done)} of {formatCount(run.total)} done"
				value={run.done}
				max={Math.max(run.total, 1)}
			/>
			<div>
				<Button variant="secondary" onclick={() => run.stop()}>Stop</Button>
			</div>
		{:else if !data}
			<p class="text-muted-foreground text-sm">Reading what would be applied…</p>
		{:else if empty}
			<p class="text-muted-foreground text-sm">Every credit of this import is already applied.</p>
		{:else}
			<p class="text-sm" data-testid="import-credit-totals">
				{formatMoney(data.totals.amount_paise)} of credit on {plural(
					data.totals.bills_settled,
					'bill',
					'bills'
				)} of {parties(data.totals.parties)}.
				{formatMoney(data.totals.credit_left_paise)} stays on account.
			</p>
			<ul class="stack m-0 list-none p-0" data-testid="import-credit-parties">
				{#each shown as p (p.party_id)}
					<li class="stack stack-tight">
						<p class="font-medium">{p.party_name} · {formatMoney(p.amount_paise)}</p>
						<ul class="text-muted-foreground text-meta m-0 list-none p-0">
							{#each p.lines as l (l.source_id + l.target_id)}
								<li>
									{l.source_number || 'Opening credit'} → {l.target_number} · due {l.target_due_on} ·
									{formatMoney(l.amount_paise)}
								</li>
							{/each}
						</ul>
					</li>
				{/each}
			</ul>
			{#if !all && data.parties.length > SHOWN}
				<div>
					<Button variant="ghost" size="sm" onclick={() => (all = true)}>
						Show all {formatCount(data.parties.length)}
					</Button>
				</div>
			{/if}
		{/if}
	{/snippet}
	{#snippet done(ended: Ended, { again })}
		<div class="stack" data-testid="import-credit-done">
			{#if ended.state === 'failed'}
				<Alert variant="tray" tone="warning">
					It stopped: {describeError(ended.cause)}. What was applied is kept; preview again to apply
					the rest.
				</Alert>
			{:else if ended.state === 'stopped'}
				<Alert variant="tray" tone="info">
					Stopped with {parties(ended.remaining)} left. Preview again to apply the rest.
				</Alert>
			{/if}
			<p class="text-sm">
				Applied {formatMoney(ended.amountPaise)} for {parties(ended.applied)}.
			</p>
			{#if ended.skipped.length > 0}
				<div class="stack stack-tight">
					<h3 class="h6">Not applied</h3>
					<ul class="m-0 list-none p-0 text-sm" data-testid="import-credit-skipped">
						{#each ended.skipped as s (s.party_id)}
							<li>{s.party_name}: {REASON[s.reason]}</li>
						{/each}
					</ul>
				</div>
			{/if}
			<div class="flex gap-2">
				{#if ended.state !== 'done' || ended.skipped.length > 0}
					<Button
						variant="secondary"
						onclick={() => {
							run.reset();
							all = false;
							void preview.refetch();
							again();
						}}
					>
						Preview again
					</Button>
				{/if}
				<Button onclick={() => onOpenChange(false)}>Close</Button>
			</div>
		</div>
	{/snippet}
</FormSheet>
