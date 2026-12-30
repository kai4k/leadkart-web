<script lang="ts">
	/** The order's stock while Inventory has not held it: reserving, or short with what is missing. */
	import { createRowSubmit } from '#lib/api/command-submit.ts';
	import { describeError } from '#lib/api/api-errors.ts';
	import SettlingTray from '#lib/components/feedback/SettlingTray.svelte';
	import { Alert, Button } from '#lib/components/ui/index.ts';
	import { retryStockReservationMutation } from '../queries.ts';
	import type { StockTrayVm } from '../order-stock-tray.ts';

	type Props = { vm: StockTrayVm; orderId: string; canRetry: boolean };
	let { vm, orderId, canRetry }: Props = $props();

	const again = retryStockReservationMutation();
	const submit = createRowSubmit(again, () => vm);
	async function tryAgain() {
		try {
			await submit({ id: orderId });
		} catch {
			/* said in the tray */
		}
	}
</script>

{#snippet retry()}
	<div>
		<Button size="sm" variant="secondary" loading={again.isPending} onclick={tryAgain}>
			Try again
		</Button>
	</div>
{/snippet}

<div class="stack" data-testid="stock-tray">
	{#if vm.kind === 'moving'}
		<SettlingTray
			testId="order-stock"
			moving
			stalled={vm.stalled}
			{canRetry}
			waiting="Reserving stock…"
			error={again.error}
			errorFallback="It could not be sent again. Try again."
		/>
		{#if vm.stalled && canRetry}
			{@render retry()}
		{/if}
	{:else}
		<Alert variant="tray" tone="warning">
			<p class="font-semibold">Stock is short</p>
			<ul>
				{#each vm.lines as line, i (i)}
					<li>{line.label}: {line.detail}</li>
				{/each}
			</ul>
			{#if vm.gap}
				<p>{vm.gap}.</p>
			{/if}
		</Alert>
		{#if again.error}
			<Alert variant="tray" tone="danger">
				{describeError(again.error, { fallback: 'It could not be sent again. Try again.' })}
			</Alert>
		{/if}
		{#if canRetry}
			{@render retry()}
		{/if}
	{/if}
</div>
