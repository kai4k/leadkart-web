<script lang="ts">
	/**
	 * Offered after a pack or an invoice is refused because held stock may no longer be sold (409 `order_stock_expired`):
	 * Go releases that hold and reserves the order's stock again, and the order's stock tray follows it.
	 */
	import { describeError, isApiError } from '#lib/api/api-errors.ts';
	import { createRowSubmit } from '#lib/api/command-submit.ts';
	import { Alert, Button } from '#lib/components/ui/index.ts';
	import { retryStockReservationMutation } from '../queries.ts';

	type Props = { orderId: string; error: unknown; onPicked?: () => void };
	let { orderId, error, onPicked }: Props = $props();

	const again = retryStockReservationMutation();
	const submit = createRowSubmit(again, () => error);
	async function pick() {
		try {
			await submit({ id: orderId });
			onPicked?.();
		} catch {
			/* said below */
		}
	}
</script>

{#if isApiError(error) && error.code === 'order_stock_expired'}
	<div>
		<Button size="sm" variant="secondary" loading={again.isPending} onclick={pick}>
			Pick another batch
		</Button>
	</div>
	{#if again.error}
		<Alert variant="tray" tone="danger">
			{describeError(again.error, { fallback: 'It could not be sent again. Try again.' })}
		</Alert>
	{/if}
{/if}
