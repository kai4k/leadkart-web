<script lang="ts">
	/**
	 * One cheque, in the detail pane: its life as stones (in hand, in clearing, then cleared or bounced), what it pays, the
	 * bank's returns and, once it bounced for a Section 138 reason, the legal clock as a second row of stones (red only
	 * when a deadline is five days away or past). The footer carries the cheque's ONE next step; the rest sit beside it.
	 * Every step but logging needs the reconcile permission (the person who collected a cheque does not also clear it).
	 */
	import { createCommandSubmit, createRowSubmit } from '#lib/api/command-submit.ts';
	import { resolve } from '$app/paths';
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { loadReasonConfirmDialog } from '#lib/components/feedback/lazy.ts';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import ConfirmButton from '#lib/components/feedback/ConfirmButton.svelte';
	import LinkedRecords from '#lib/components/data/LinkedRecords.svelte';
	import ListRow from '#lib/components/data/ListRow.svelte';
	import { Alert, Badge, Button, DescriptionList, Stepper } from '#lib/components/ui/index.ts';
	import { codeCopy } from '#lib/api/code-copy.ts';
	import { ApiError } from '#lib/api/api-errors.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { formatDate, formatDateTime, formatMoney } from '#lib/utils/format.ts';
	import { journeyStones } from '#lib/utils/journey-stones.ts';
	import {
		clearChequeMutation,
		depositChequeMutation,
		representChequeMutation,
		settleChequeMutation,
		undoChequeStepMutation,
		chequeQuery
	} from '../queries';
	import type { ChequeDto } from '../schemas';
	import {
		allocationLabel,
		canAllocate,
		chequeSteps,
		chequeStateView,
		legalSteps,
		legalStageLabel,
		RETURN_REASON_LABELS,
		UNDO_STEP_COPY,
		type ChequeUndoStep
	} from '../view-models';
	import ChequeAllocateSheet from './ChequeAllocateSheet.svelte';
	import ChequeAllocationRow from './ChequeAllocationRow.svelte';
	import ChequeStepDialog from './ChequeStepDialog.svelte';

	let { id }: { id: string } = $props();

	const detail = chequeQuery(() => id);
	const canReconcile = $derived(session.canAny(P.ordersChequesReconcile));

	const deposit = depositChequeMutation();
	const clear = clearChequeMutation();
	const represent = representChequeMutation();
	const settle = settleChequeMutation();
	const submitDeposit = createRowSubmit(deposit, () => detail.data);
	const submitClear = createRowSubmit(clear, () => detail.data);
	const submitRepresent = createRowSubmit(represent, () => detail.data);
	const submitSettle = createRowSubmit(settle, () => detail.data);
	// the order this cheque was for was cancelled: what it pays is changed from the list below
	const orderCancelled = $derived(
		[deposit, clear, represent, settle].some(
			(m) => m.error instanceof ApiError && m.error.code === 'cheque_order_cancelled'
		)
	);
	const busy = $derived(
		deposit.isPending || clear.isPending || represent.isPending || settle.isPending
	);

	const undo = undoChequeStepMutation();
	let undoing = $state<ChequeUndoStep>();
	let undoOpen = $state(false);
	const submitUndo = createCommandSubmit(undo, () => (undoOpen ? `${id}:${undoing}` : null));
	let dialog = $state<'bounce' | 'return' | 'notice' | 'complaint' | null>(null);
	let allocating = $state(false);
	const canRecord = $derived(session.canAny(P.ordersPaymentsRecord));

	type Journey = 'in_hand' | 'in_clearing' | 'cleared';
	const JOURNEY: readonly Journey[] = ['in_hand', 'in_clearing', 'cleared'];
	const STONE_LABEL: Record<Journey | 'bounced' | 'settled', string> = {
		in_hand: 'In hand',
		in_clearing: 'In clearing',
		cleared: 'Cleared',
		bounced: 'Bounced',
		settled: 'Settled'
	};
	function stones(c: ChequeDto) {
		if (c.state === 'bounced' || c.state === 'settled') {
			return journeyStones(JOURNEY, 'in_clearing', (k) => STONE_LABEL[k]);
		}
		const at: Journey =
			c.state === 'deposited' ? 'in_clearing' : c.state === 'cleared' ? 'cleared' : 'in_hand';
		return journeyStones(JOURNEY, at, (k) => STONE_LABEL[k]);
	}

	/** " on Invoice INV-7": the order a bounce charge was fixed on, when this cheque pays it. */
	function chargedOn(c: ChequeDto, r: ChequeDto['returns'][number]): string {
		const a = c.allocations.find((x) => x.order_id === r.charged_order_id);
		return a ? ` on ${allocationLabel(a)}` : '';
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
						last={i === 2 && c.state !== 'bounced' && c.state !== 'settled'}
					/>
				{/each}
				{#if c.state === 'bounced'}
					<Stepper.Step index={4} label={STONE_LABEL.bounced} state="error" last />
				{:else if c.state === 'settled'}
					<Stepper.Step index={4} label={STONE_LABEL.settled} state="complete" last />
				{/if}
			</Stepper.Root>

			{#if orderCancelled}
				<Alert variant="tray" tone="warning" data-testid="cheque-order-cancelled">
					{codeCopy('cheque_order_cancelled')}
				</Alert>
			{/if}

			<DescriptionList items={facts(c)} />

			<section class="stack stack-tight" aria-label="Pays" data-testid="cheque-allocations">
				<h3 class="h6">Pays</h3>
				{#each c.allocations as a (a.order_id)}
					<ChequeAllocationRow allocation={a} />
				{:else}
					<p class="text-muted-foreground text-sm">Not allocated to an order yet.</p>
				{/each}
				{#if c.unallocated_paise > 0 && c.allocations.length > 0}
					<p class="text-muted-foreground text-meta">
						{formatMoney(c.unallocated_paise)} is not allocated yet.
					</p>
				{/if}
				{#if canRecord && canAllocate(c)}
					<div>
						<Button variant="secondary" size="sm" onclick={() => (allocating = true)}>
							{c.state === 'cleared' ? 'Allocate the rest' : 'Change what it pays'}
						</Button>
					</div>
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
									? ` · charged to the customer ${formatMoney(r.customer_charge_paise)}${chargedOn(c, r)}`
									: ''}{/snippet}
							{#snippet meta()}{r.settled_on
									? `Settled ${formatDate(r.settled_on)}`
									: `Presentation ${r.presentation}`}{/snippet}
						</ListRow>
					{/each}
				</section>
			{/if}

			{#if c.corrections.length}
				<section
					class="stack stack-tight"
					aria-label="Corrections"
					data-testid="cheque-corrections"
				>
					<h3 class="h6">Corrections</h3>
					{#each c.corrections as x (x.corrected_at)}
						<ListRow>
							{#snippet title()}{UNDO_STEP_COPY[x.step].undone}{/snippet}
							{#snippet sub()}{x.reason} · {formatDateTime(x.corrected_at)}{/snippet}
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
			{#if steps.undo}
				{@const step = steps.undo}
				<Button
					variant="ghost"
					onclick={() => {
						undoing = step;
						undoOpen = true;
					}}
				>
					{UNDO_STEP_COPY[step].label}
				</Button>
			{/if}
			{#if steps.handBack}
				<Button variant="ghost" onclick={() => (dialog = 'return')}>Hand back</Button>
			{/if}
			{#if steps.bounce}
				<Button variant="ghost" onclick={() => (dialog = 'bounce')}>
					{c.state === 'cleared' ? 'Returned after clearing' : 'Bounced'}
				</Button>
			{/if}
			{#if steps.notice}
				<Button variant="secondary" onclick={() => (dialog = 'notice')}>Record notice</Button>
			{/if}
			{#if steps.complaint}
				<Button variant="secondary" onclick={() => (dialog = 'complaint')}>Record complaint</Button>
			{/if}
			{#if steps.settle}
				<ConfirmButton
					label="Mark settled"
					variant="secondary"
					description="The cheque is closed as settled. This cannot be undone."
					loading={busy}
					onConfirm={() => void submitSettle({ id }).catch(() => {})}
				/>
			{/if}
			{#if steps.represent}
				<ConfirmButton
					label="Present again"
					variant="secondary"
					description="The cheque goes to the bank again. This cannot be undone."
					loading={busy}
					onConfirm={() => void submitRepresent({ id }).catch(() => {})}
				/>
			{/if}
			{#if steps.deposit}
				<ConfirmButton
					label="Deposit"
					description="The cheque is recorded as given to the bank. This cannot be undone."
					loading={busy}
					onConfirm={() => void submitDeposit({ id }).catch(() => {})}
				/>
			{/if}
			{#if steps.clear}
				<ConfirmButton
					label="Mark cleared"
					description="The money is recorded as received. This cannot be undone."
					loading={busy}
					onConfirm={() => void submitClear({ id }).catch(() => {})}
				/>
			{/if}
		{/snippet}

		{#if undoing}
			<LazyComponent
				load={loadReasonConfirmDialog}
				when={undoOpen}
				onerror={() => (undoOpen = false)}
				props={{
					open: undoOpen,
					onOpenChange: (o: boolean) => (undoOpen = o),
					title: `${UNDO_STEP_COPY[undoing].label}?`,
					description: `${UNDO_STEP_COPY[undoing].effect} Give at least 10 characters.`,
					variant: 'danger',
					confirmLabel: UNDO_STEP_COPY[undoing].label,
					reasonLabel: 'Reason (required, audited)',
					reasonMinLength: 10,
					reasonMaxLength: 1000,
					messages: {
						failed: 'This could not be undone. Try again.',
						forbidden: "You don't have permission to change this cheque.",
						notFound: "This cheque isn't in your view any more.",
						conflict: 'This cheque has moved on and this step cannot be undone.'
					},
					onConfirm: async (reason: string) => {
						await submitUndo({ id, step: undoing!, req: { reason } });
					}
				}}
			/>
		{/if}

		<ChequeStepDialog cheque={c} kind={dialog} onClose={() => (dialog = null)} />
		{#if canRecord}
			<ChequeAllocateSheet
				cheque={c}
				bind:open={allocating}
				onOpenChange={(o) => (allocating = o)}
			/>
		{/if}
	{/snippet}
</QueryState>
