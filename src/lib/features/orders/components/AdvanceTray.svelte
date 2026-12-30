<script lang="ts">
	/** The order's advance: received of due, who waived it, and how to replace a short one. */
	import { resolve } from '$app/paths';
	import { Alert } from '#lib/components/ui/index.ts';
	import type { AdvanceTrayVm } from '../order-advance';

	type Props = {
		vm: AdvanceTrayVm;
		/** The receipt of a short advance the order already holds: Go takes one, so it is cancelled there first. */
		receiptId?: string;
	};
	let { vm, receiptId }: Props = $props();
</script>

<Alert variant="tray" tone={vm.tone} data-testid="advance-tray">
	<p class="font-semibold">{vm.line}</p>
	{#if vm.waived}
		<p class="text-muted-foreground text-meta">{vm.waived}</p>
	{/if}
	{#if receiptId}
		<p class="text-meta">
			To record a full advance, cancel this one from <a
				class="underline"
				href={resolve('/(app)/payments/[view=paymentview]/[[id=uuid]]', {
					view: 'receipts',
					id: receiptId
				})}
			>
				its receipt
			</a> first.
		</p>
	{/if}
</Alert>
