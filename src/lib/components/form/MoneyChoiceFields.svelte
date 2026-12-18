<script lang="ts">
	/**
	 * What happens to money a cancel frees: the choices are Go's (`options`: only what the cancel would accept now,
	 * none preselected, so the person decides), a refund asks how and when it is paid back, and a cancel that cannot
	 * decide the money yet says why (`note`). The same fields serve the cancel of an order and the cancel of a receipt
	 * that takes its order with it; no rule of what is allowed lives here.
	 */
	import { Alert } from '#lib/components/ui/index.ts';
	import RadioGroup from './RadioGroup.svelte';
	import RadioItem from './RadioItem.svelte';
	import RefundFields from './RefundFields.svelte';

	type Props = {
		/** the question: "₹500 has come in for this order" */
		heading: string;
		options: readonly { value: string; label: string }[];
		money: string;
		method: string;
		reference: string;
		refundedOn: string;
		/** the money cannot be decided now (cheques in hand, an invoice just issued) */
		note?: string;
		/** the caller may record payments: a refund is a payment */
		canRefund: boolean;
		/** said under a refund the caller may not make */
		refundBlocked?: string;
		error?: string | null;
		/** the refund's own field errors, under `refund.` */
		errors?: Record<string, string | undefined>;
	};
	let {
		heading,
		options,
		money = $bindable(),
		method = $bindable(),
		reference = $bindable(),
		refundedOn = $bindable(),
		note,
		canRefund,
		refundBlocked = 'You need permission to record payments.',
		error,
		errors = {}
	}: Props = $props();
</script>

{#if note}
	<Alert variant="tray" tone="warning" role="note" data-testid="money-choice-note">{note}</Alert>
{/if}
{#if options.length > 0}
	<RadioGroup label={heading} bind:value={money} name="money" required {error}>
		{#each options as o (o.value)}
			<RadioItem
				value={o.value}
				label={o.label}
				hint={o.value === 'refund' && !canRefund ? refundBlocked : undefined}
				disabled={o.value === 'refund' && !canRefund}
			/>
		{/each}
	</RadioGroup>
	{#if money === 'refund' && canRefund}
		<RefundFields bind:method bind:reference bind:refundedOn prefix="refund." {errors} />
	{/if}
{/if}
