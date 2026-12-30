<script lang="ts">
	/**
	 * Why the confirm stopped: Go's 409 `credit_hold` (a status tray, so the colour is never the only signal). It names the
	 * reasons and the position the gate judged. A person who holds `orders.credit.override` can confirm anyway by giving a
	 * reason that is kept on the order; anyone else is told who to ask. The component only collects the reason: the
	 * parent sends it.
	 */
	import type { CreditHold } from '#lib/api/api-errors.ts';
	import { TextareaField } from '#lib/components/form/index.ts';
	import { Alert, Button } from '#lib/components/ui/index.ts';
	import { formatMoney } from '#lib/utils/format.ts';
	import { balanceText } from '#lib/utils/balance-text.ts';
	import { creditReasonLine, MAX_CREDIT_OVERRIDE_REASON } from '../credit-copy';

	type Props = {
		hold: CreditHold;
		/** The caller holds `orders.credit.override`. */
		canOverride: boolean;
		busy?: boolean;
		/** Go refused the override (`credit_override_denied`): said on the reason field. */
		error?: string;
		/** Confirms the order past the hold, with the reason given. */
		onOverride: (reason: string) => void;
	};
	let { hold, canOverride, busy = false, error, onOverride }: Props = $props();

	let reason = $state('');
	const ready = $derived(reason.trim().length > 0);
</script>

<Alert variant="tray" tone="danger" data-testid="credit-hold">
	<p class="font-semibold">Credit hold: {creditReasonLine(hold.reasons)}</p>
	<p class="text-muted-foreground text-meta">
		{balanceText(hold.exposurePaise)}{hold.limitPaise > 0
			? ` against a limit of ${formatMoney(hold.limitPaise)}`
			: ''}.{hold.creditToApplyPaise > 0
			? ` ${formatMoney(hold.creditToApplyPaise)} credit to apply is already counted.`
			: ''}
	</p>
	{#if canOverride}
		<form
			class="stack stack-tight mt-3"
			onsubmit={(e) => {
				e.preventDefault();
				if (ready) onOverride(reason.trim());
			}}
		>
			<TextareaField
				label="Why confirm anyway?"
				name="credit_override_reason"
				bind:value={reason}
				maxlength={MAX_CREDIT_OVERRIDE_REASON}
				rows={2}
				required
				hint="Kept on the order."
				{error}
			/>
			<div class="form-footer">
				<Button type="submit" size="sm" variant="secondary" loading={busy} disabled={!ready}>
					Confirm anyway
				</Button>
			</div>
		</form>
	{:else}
		<p class="mt-2">Ask someone who can override a credit hold, or take a payment first.</p>
	{/if}
</Alert>
