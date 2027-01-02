<script lang="ts">
	/**
	 * One medicine, in the detail pane: its state, the stock Go totals over its batches, what is fixed about it (HSN,
	 * GST rate, pack; what an import left missing, in the shared tray), then the batches in the order they are sold (FEFO), all batches, and the stock ledger. The footer
	 * carries what the caller may do: add a batch, edit, make inactive or active again (a medicine is never deleted).
	 * What the caller may do comes from their permissions; Go decides every write.
	 */
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import { Badge, Button, ConfirmDialog, DescriptionList, Tabs } from '#lib/components/ui/index.ts';
	import { Icon, Plus } from '#lib/icons/index.ts';
	import { ACTION, P, session } from '#lib/features/auth/index.ts';
	import { createDialogState, useUrlTab } from '#lib/hooks/index.ts';
	import MissingFieldsTray from '#lib/components/feedback/MissingFieldsTray.svelte';
	import {
		deactivateProductMutation,
		productLedger,
		productQuery,
		reactivateProductMutation
	} from '../queries';
	import {
		productCorrectable,
		productFacts,
		productMeta,
		productStatus,
		stockFigures
	} from '../view-models';
	import CorrectProductSheet from './CorrectProductSheet.svelte';
	import AddBatchSheet from './AddBatchSheet.svelte';
	import BatchesSection from './BatchesSection.svelte';
	import LedgerTable from './LedgerTable.svelte';
	import ProductEditSheet from './ProductEditSheet.svelte';

	let { id }: { id: string } = $props();

	const detail = productQuery(() => id);
	const canEdit = $derived(session.canAny(...ACTION.catalogManage));
	const canStock = $derived(session.canAny(...ACTION.stockManage));
	const canBlock = $derived(session.canAny(P.inventoryStockBlock));
	const canUnblock = $derived(session.canAny(P.inventoryStockUnblock));
	const canReadStock = $derived(session.canAny(P.inventoryStockRead, P.inventoryStockManage));

	// Batches and the ledger need stock read (Go: inventory.stock.read|manage); a catalog-only reader (the app's own
	// access rule) sees the medicine on its facts, and nothing under them is read. The open tab is the URL's (`?tab=`).
	const SECTIONS = ['fefo', 'all', 'ledger'] as const;
	type Section = (typeof SECTIONS)[number];
	const tab = useUrlTab('fefo', SECTIONS);
	const section = $derived(tab.value as Section);
	const ledger = productLedger(
		() => id,
		() => section === 'ledger' && canReadStock
	);

	const edit = createDialogState();
	const addBatch = createDialogState();
	const correct = createDialogState();
	const deactivateDialog = createDialogState();
	const deactivate = deactivateProductMutation();
	const reactivate = reactivateProductMutation();

	// a failure is reported by the global mutation handler (a toast); the dialog just stays open
	async function confirmDeactivate() {
		try {
			await deactivate.mutateAsync({ id });
			deactivateDialog.onOpenChange(false);
		} catch {
			/* reported */
		}
	}
</script>

<QueryState query={detail} noun="medicine" notFound="This medicine is no longer available to you.">
	{#snippet children(product)}
		{@const status = productStatus(product, new Date())}
		<DetailPane
			testId="product-detail"
			footer={canEdit || (canStock && product.is_active) ? productActions : undefined}
			keys={canEdit ? { e: () => edit.show() } : undefined}
		>
			{#snippet title()}<span data-testid="product-title">{product.name}</span>{/snippet}
			{#snippet meta()}<p>{productMeta(product)}</p>{/snippet}
			{#snippet badge()}<Badge variant={status.variant}>{status.label}</Badge>{/snippet}

			<DescriptionList cols={3} items={stockFigures(product)} />
			<!-- what an import left out, and what that blocks; filled from Edit (fill-only: Go never clears a value) -->
			{#if product.missing_fields.length > 0}
				<MissingFieldsTray kind="product" gaps={product.missing_fields}>
					{#if canEdit && product.is_active}
						<Button size="sm" variant="secondary" onclick={() => edit.show()}>Fill in</Button>
					{/if}
				</MissingFieldsTray>
			{/if}
			<DescriptionList items={productFacts(product)} />

			{#if canReadStock}
				<Tabs.Root value={section} onValueChange={tab.set}>
					<Tabs.List aria-label="Batches and stock ledger">
						<Tabs.Trigger value="fefo">Sell first</Tabs.Trigger>
						<Tabs.Trigger value="all">All batches</Tabs.Trigger>
						<Tabs.Trigger value="ledger">Ledger</Tabs.Trigger>
					</Tabs.List>
					<!-- every panel exists (each trigger controls one); only the open one renders, so only it is read -->
					<Tabs.Content value="fefo">
						{#if section === 'fefo'}
							<BatchesSection {product} mode="fefo" canManage={canStock} {canBlock} {canUnblock} />
						{/if}
					</Tabs.Content>
					<Tabs.Content value="all">
						{#if section === 'all'}
							<BatchesSection {product} mode="all" canManage={canStock} {canBlock} {canUnblock} />
						{/if}
					</Tabs.Content>
					<Tabs.Content value="ledger">
						{#if section === 'ledger'}
							<LedgerTable list={ledger} showBatch caption="Stock ledger of this medicine" />
						{/if}
					</Tabs.Content>
				</Tabs.Root>
			{/if}
		</DetailPane>

		{#snippet productActions()}
			{#if canEdit && product.is_active}
				<Button variant="ghost" onclick={() => deactivateDialog.show()}>Make inactive</Button>
			{:else if canEdit}
				<Button
					variant="ghost"
					loading={reactivate.isPending}
					onclick={() => reactivate.mutate({ id })}
				>
					Make active again
				</Button>
			{/if}
			<div class="flex items-center gap-2">
				{#if canEdit}
					{#if productCorrectable(product)}
						<Button variant="ghost" onclick={() => correct.show()}>Correct details</Button>
					{/if}
					<Button variant="secondary" onclick={() => edit.show()}>Edit</Button>
				{/if}
				{#if canStock && product.is_active}
					<Button onclick={() => addBatch.show()}>
						<Icon icon={Plus} size="xs" /> Add batch
					</Button>
				{/if}
			</div>
		{/snippet}

		<ProductEditSheet bind:open={edit.open} onOpenChange={edit.onOpenChange} {product} />
		<CorrectProductSheet bind:open={correct.open} onOpenChange={correct.onOpenChange} {product} />
		<AddBatchSheet bind:open={addBatch.open} onOpenChange={addBatch.onOpenChange} {product} />
		<ConfirmDialog
			bind:open={deactivateDialog.open}
			onOpenChange={deactivateDialog.onOpenChange}
			title="Make {product.name} inactive?"
			description="It stays on record with its batches and stock, and past orders keep it. It takes no new batch until you make it active again."
			confirmLabel="Make inactive"
			variant="warning"
			loading={deactivate.isPending}
			onConfirm={confirmDeactivate}
		/>
	{/snippet}
</QueryState>
