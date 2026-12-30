<script lang="ts">
	/**
	 * Confirm, then one draft purchase order per supplier. It stays open while a supplier's order failed, and the confirm
	 * button then sends only those again.
	 */
	import MissingFieldNote from '#lib/components/feedback/MissingFieldNote.svelte';
	import { ConfirmDialog } from '#lib/components/ui/index.ts';
	import { describeError } from '#lib/api/api-errors.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { plural } from '#lib/utils/format.ts';
	import type { ReorderOutcome, ReorderPlan } from '../bulk-reorder';
	import { bulkReorderMutation } from '../queries';

	let {
		plan,
		onMade,
		onClose
	}: {
		plan: ReorderPlan;
		/** the items now on an order */
		onMade: (itemIds: string[]) => void;
		onClose: () => void;
	} = $props();

	const make = bulkReorderMutation();
	// one command per supplier for as long as this dialog is open
	const ids: Record<string, string> = {};
	const commandIdFor = (supplierId: string) => (ids[supplierId] ??= crypto.randomUUID());
	let failed = $state.raw<ReorderOutcome['failed']>([]);
	const pending = $derived(failed.length > 0 ? failed.map((f) => f.order) : plan.orders);
	const unpriced = $derived(pending.some((o) => o.unpriced));

	async function confirm() {
		const outcome = await make.mutateAsync({ orders: pending, commandIdFor });
		onMade(outcome.made.flatMap((o) => o.items.map((i) => i.id)));
		failed = outcome.failed;
		if (outcome.failed.length === 0) onClose();
	}
</script>

<ConfirmDialog
	open
	title={pending.length > 0
		? `Make ${plural(pending.length, 'purchase order', 'purchase orders')}?`
		: 'No supplier to order from'}
	description={pending.length > 0
		? 'Each is saved as a draft: place it to send it. The items stay on this list until then.'
		: undefined}
	confirmLabel={failed.length > 0 ? 'Try again' : 'Make orders'}
	cancelLabel={failed.length > 0 ? 'Close' : 'Cancel'}
	loading={make.isPending}
	confirmDisabled={pending.length === 0}
	onConfirm={confirm}
	onOpenChange={(open) => {
		if (!open) onClose();
	}}
>
	{#snippet body()}
		{#if failed.length > 0}
			<div role="alert" class="stack stack-tight body-sm text-destructive">
				{#each failed as f (f.order.supplierId)}
					<p>{f.order.supplierName}: not ordered. {describeError(f.error)}</p>
					<MissingFieldNote
						error={f.error}
						caps={session.capabilities}
						inTenantContext={session.inTenantContext}
					/>
				{/each}
			</div>
		{/if}
		{#each pending as order (order.supplierId)}
			<div class="body-sm">
				<p class="font-medium">{order.supplierName}</p>
				<ul>
					{#each order.items as item (item.id)}
						<li>{item.name} × {item.qty.toLocaleString('en-IN')}</li>
					{/each}
				</ul>
			</div>
		{/each}
		{#if unpriced}
			<p class="body-sm text-muted-foreground">
				Items with no known rate are saved at zero. Enter the rate on the draft before placing it.
			</p>
		{/if}
		{#if plan.skipped.length > 0}
			<p class="body-sm text-muted-foreground">
				Skipped, no supplier yet: {plan.skipped.join(', ')}
			</p>
		{/if}
	{/snippet}
</ConfirmDialog>
