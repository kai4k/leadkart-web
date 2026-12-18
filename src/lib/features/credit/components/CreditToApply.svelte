<script lang="ts">
	/**
	 * The credit a party has and has not applied, in a tray: one row per credit (oldest first) with what is left of it
	 * and "Apply credit", which opens the apply sheet for that one. A warning when a bill of the party is overdue (the
	 * `overdue` the caller read from the party's own payables or receivables): the credit would settle it. Nothing is
	 * drawn while no credit is left, or while it is read.
	 */
	import { untrack } from 'svelte';
	import { codeCopy } from '#lib/api/code-copy.ts';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { Alert, Button } from '#lib/components/ui/index.ts';
	import { createDialogState } from '#lib/hooks/index.ts';
	import { formatDate, formatMoney } from '#lib/utils/format.ts';
	import type { CreditToApplyProps } from '../lazy';
	import { partyCreditsQuery } from '../queries';
	import type { PartyCredit } from '../schemas';
	import { creditLabel } from '../view-models';

	let { side: sideProp, party, overdue, canApply }: CreditToApplyProps = $props();
	const side = untrack(() => sideProp);

	const credits = partyCreditsQuery(side, () => party.id);
	const apply = createDialogState();
	let chosen = $state<PartyCredit>();
	const total = $derived(credits.data?.credit_to_apply_paise ?? 0);

	function open(credit: PartyCredit) {
		chosen = credit;
		apply.show();
	}
</script>

{#if total > 0 && credits.data}
	<Alert
		variant="tray"
		tone={overdue ? 'warning' : 'info'}
		role="note"
		title={`Credit to apply ${formatMoney(total)}`}
		data-testid="credit-to-apply"
	>
		{#if overdue}
			<p>Some bills are overdue.</p>
		{/if}
		<ul class="m-0 flex list-none flex-col gap-2 p-0">
			{#each credits.data.credits as credit (credit.source_kind + credit.source_id)}
				<li class="flex items-center justify-between gap-3">
					<span class="min-w-0">
						<span class="font-medium">{creditLabel(credit.source_kind, credit.number)}</span>
						<span class="text-muted-foreground text-meta">
							· {formatDate(credit.date)} · {formatMoney(credit.available_paise)} left
						</span>
					</span>
					{#if canApply && credit.settling}
						<!-- the order it came from is cancelled and its money has not settled: Go would refuse it (order_settling) -->
						<span class="text-muted-foreground text-meta" data-testid="credit-settling">
							{codeCopy('order_settling')}
						</span>
					{:else if canApply}
						<Button variant="secondary" size="sm" onclick={() => open(credit)}>Apply credit</Button>
					{/if}
				</li>
			{/each}
		</ul>
	</Alert>
{/if}

{#if chosen}
	<LazyComponent
		load={() => import('./ApplyCreditSheet.svelte')}
		when={apply.open}
		onerror={() => (apply.open = false)}
		props={{
			side,
			open: apply.open,
			onOpenChange: apply.onOpenChange,
			party,
			source: {
				kind: chosen.source_kind,
				id: chosen.source_id,
				number: chosen.number,
				availablePaise: chosen.available_paise
			}
		}}
	/>
{/if}
