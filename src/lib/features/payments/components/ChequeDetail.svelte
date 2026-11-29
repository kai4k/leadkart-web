<script lang="ts">
	/**
	 * One cheque, in the detail pane: its life as stones (in hand, in clearing, then cleared or bounced), what it pays, the
	 * bank's returns and, once it bounced for a Section 138 reason, the legal clock as a second row of stones (red only
	 * when a deadline is five days away or past). The footer carries the cheque's ONE next step; the rest sit beside it.
	 * Every step but logging needs the reconcile permission (the person who collected a cheque does not also clear it).
	 */
	import { resolve } from '$app/paths';
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import LinkedRecords from '#lib/components/data/LinkedRecords.svelte';
	import ListRow from '#lib/components/data/ListRow.svelte';
	import { Badge, Button, DescriptionList, Stepper } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { formatDate, formatMoney } from '#lib/utils/format.ts';
	import { journeyStones } from '#lib/utils/journey-stones.ts';
	import {
		clearChequeMutation,
		depositChequeMutation,
		representChequeMutation,
		settleChequeMutation,
		chequeQuery
	} from '../queries';
	import type { ChequeDto } from '../schemas';
	import {
		chequeSteps,
		chequeStateView,
		legalSteps,
		legalStageLabel,
		RETURN_REASON_LABELS
	} from '../view-models';
	import ChequeStepDialog from './ChequeStepDialog.svelte';

	let { id }: { id: string } = $props();

	const detail = chequeQuery(() => id);
	const canReconcile = $derived(session.canAny(P.ordersChequesReconcile));

	const deposit = depositChequeMutation();
	const clear = clearChequeMutation();
	const represent = representChequeMutation();
	const settle = settleChequeMutation();
	const busy = $derived(
		deposit.isPending || clear.isPending || represent.isPending || settle.isPending
	);

	let dialog = $state<'bounce' | 'return' | 'notice' | null>(null);

	type Journey = 'in_hand' | 'in_clearing' | 'cleared';
	const JOURNEY: readonly Journey[] = ['in_hand', 'in_clearing', 'cleared'];
	const STONE_LABEL: Record<Journey | 'bounced', string> = {
		in_hand: 'In hand',
		in_clearing: 'In clearing',
		cleared: 'Cleared',
		bounced: 'Bounced'
	};
	function stones(c: ChequeDto) {
		if (c.state === 'bounced') return journeyStones(JOURNEY, 'in_clearing', (k) => STONE_LABEL[k]);
		const at: Journey =
			c.state === 'deposited' ? 'in_clearing' : c.state === 'cleared' ? 'cleared' : 'in_hand';
		return journeyStones(JOURNEY, at, (k) => STONE_LABEL[k]);
	}

	function facts(c: ChequeDto) {
		return [
			{ label: 'Drawn on', value: `${c.drawee_bank}${c.drawee_ifsc ? ` (${c.drawee_ifsc})` : ''}` },
			{ label: 'Customer', value: c.customer_name || null },
			{ label: 'Dated', value: formatDate(c.cheque_date) },
			{ label: 'Received', value: formatDate(c.received_on) },
			{ label: 'Valid until', value: formatDate(c.stale_on) },
			{ label: 'Presented', value: c.presentations > 1 ? `${c.presentations} times` : null },
			{ label: 'Deposited', value: c.deposited_on ? formatDate(c.deposited_on) : null },
			{ label: 'Cleared', value: c.cleared_on ? formatDate(c.cleared_on) : null },
			{
				label: 'Handed back',
				value: c.returned_on ? `${formatDate(c.returned_on)}: ${c.returned_reason}` : null
			},
			{ label: 'Notes', value: c.notes || null, span: 2 as const, multiline: true }
		].filter((f) => f.value);
	}
</script>

<QueryState query={detail} noun="cheque" notFound="This cheque is no longer available to you.">
	{#snippet children(c)}
		{@const state = chequeStateView(c.state)}
		{@const steps = chequeSteps(c)}
		{@const hasStep = Object.values(steps).some(Boolean)}
		<DetailPane testId="cheque-detail" footer={canReconcile && hasStep ? chequeFooter : undefined}>
			{#snippet title()}<span data-testid="cheque-title">{c.drawer_name}</span>{/snippet}
			{#snippet meta()}<p>{c.drawee_bank} · {c.number} · {formatMoney(c.amount_paise)}</p>{/snippet}
			{#snippet badge()}<Badge variant={state.variant}>{state.label}</Badge>{/snippet}

			<Stepper.Root variant="stones" ariaLabel="Cheque journey">
				{#each stones(c) as stone, i (stone.key)}
					<Stepper.Step
						index={i + 1}
						label={stone.label}
						state={stone.state}
						last={i === 2 && c.state !== 'bounced'}
					/>
				{/each}
				{#if c.state === 'bounced'}
					<Stepper.Step index={4} label={STONE_LABEL.bounced} state="error" last />
				{/if}
			</Stepper.Root>

			<DescriptionList items={facts(c)} />

			<section class="stack stack-tight" aria-label="Pays" data-testid="cheque-allocations">
				<h3 class="h6">Pays</h3>
				{#each c.allocations as a (a.order_id)}
					<ListRow>
						{#snippet title()}Order{/snippet}
						{#snippet amount()}{formatMoney(a.amount_paise)}{/snippet}
					</ListRow>
				{:else}
					<p class="text-muted-foreground text-sm">Not allocated to an order yet.</p>
				{/each}
				{#if c.unallocated_paise > 0 && c.allocations.length > 0}
					<p class="text-muted-foreground text-meta">
						{formatMoney(c.unallocated_paise)} is not allocated yet.
					</p>
				{/if}
			</section>

			{#if c.returns.length}
				<section class="stack stack-tight" aria-label="Returns" data-testid="cheque-returns">
					<h3 class="h6">Returned by the bank</h3>
					{#each c.returns as r (r.presentation)}
						<ListRow>
							{#snippet title()}{RETURN_REASON_LABELS[r.reason]}{/snippet}
							{#snippet sub()}Memo {formatDate(r.memo_received_on)}{r.bank_charge_paise
									? ` · bank charge ${formatMoney(r.bank_charge_paise)}`
									: ''}{r.customer_charge_paise
									? ` · charged to the customer ${formatMoney(r.customer_charge_paise)}`
									: ''}{/snippet}
							{#snippet meta()}{r.settled_on
									? `Settled ${formatDate(r.settled_on)}`
									: `Presentation ${r.presentation}`}{/snippet}
						</ListRow>
					{/each}
				</section>
			{/if}

			{#if c.legal && c.legal.stage !== 'not_eligible'}
				<section
					class="stack stack-tight"
					aria-label="Section 138 clock"
					data-testid="cheque-legal"
				>
					<div class="flex items-center gap-2">
						<h3 class="h6 flex-1">Section 138 clock</h3>
						<span class="text-muted-foreground text-meta">{legalStageLabel(c.legal.stage)}</span>
					</div>
					<Stepper.Root variant="stones" ariaLabel="Section 138 deadlines">
						{#each legalSteps(c.legal) as step, i (step.label)}
							<Stepper.Step
								index={i + 1}
								label={`${step.label} ${step.date}`}
								state={step.urgent
									? 'error'
									: step.state === 'done'
										? 'complete'
										: step.state === 'running'
											? 'current'
											: 'pending'}
								last={i === 2}
							/>
						{/each}
					</Stepper.Root>
				</section>
			{/if}

			<LinkedRecords
				label="Related records"
				items={session.canAny(P.crmLeadsRead)
					? [
							{
								href: resolve('/(app)/leads/[id=uuid]', { id: c.customer_lead_id }),
								label: c.customer_name || 'Customer',
								app: 'leads' as const
							}
						]
					: []}
			/>
		</DetailPane>

		{#snippet chequeFooter()}
			{#if steps.handBack}
				<Button variant="ghost" onclick={() => (dialog = 'return')}>Hand back</Button>
			{/if}
			{#if steps.bounce}
				<Button variant="ghost" onclick={() => (dialog = 'bounce')}
					>{c.state === 'cleared' ? 'Returned after clearing' : 'Bounced'}</Button
				>
			{/if}
			{#if steps.notice}
				<Button variant="secondary" onclick={() => (dialog = 'notice')}>Record notice</Button>
			{/if}
			{#if steps.settle}
				<Button variant="secondary" loading={busy} onclick={() => settle.mutate({ id })}
					>Mark settled</Button
				>
			{/if}
			{#if steps.represent}
				<Button variant="secondary" loading={busy} onclick={() => represent.mutate({ id })}
					>Present again</Button
				>
			{/if}
			{#if steps.deposit}
				<Button loading={busy} onclick={() => deposit.mutate({ id })}>Deposit</Button>
			{/if}
			{#if steps.clear}
				<Button loading={busy} onclick={() => clear.mutate({ id })}>Mark cleared</Button>
			{/if}
		{/snippet}

		<ChequeStepDialog chequeId={c.id} kind={dialog} onClose={() => (dialog = null)} />
	{/snippet}
</QueryState>
