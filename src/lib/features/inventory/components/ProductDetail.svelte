<script lang="ts">
	/**
	 * One medicine, in the detail pane: its state, the stock Go totals over its batches, what is fixed about it (HSN,
	 * GST rate, pack), then the batches in the order they are sold (FEFO), all batches, and the stock ledger. The footer
	 * carries what the caller may do: add a batch, edit, make inactive or active again (a medicine is never deleted).
	 * What the caller may do comes from their permissions; Go decides every write.
	 */
	import ActionFooter from '#lib/components/form/ActionFooter.svelte';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import { Badge, Button, ConfirmDialog, DescriptionList, Tabs } from '#lib/components/ui/index.ts';
	import { Icon, Plus } from '#lib/icons/index.ts';
	import { ACTION, P, session } from '#lib/features/auth/index.ts';
	import { createDialogState, useUrlTab } from '#lib/hooks/index.ts';
	import { formatBps, formatDate, formatMoney } from '#lib/utils/format.ts';
	import {
		deactivateProductMutation,
		productLedger,
		productQuery,
		reactivateProductMutation
	} from '../queries';
	import type { Product } from '../schemas';
	import { productStatus, stockFigures } from '../view-models';
	import AddBatchSheet from './AddBatchSheet.svelte';
	import BatchesSection from './BatchesSection.svelte';
	import LedgerTable from './LedgerTable.svelte';
	import ProductEditSheet from './ProductEditSheet.svelte';

	let { id }: { id: string } = $props();

	const detail = productQuery(() => id);
	const canEdit = $derived(session.canAny(...ACTION.catalogManage));
	const canStock = $derived(session.canAny(...ACTION.stockManage));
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

	function facts(p: Product) {
		return [
			{ label: 'HSN code', value: p.hsn_code, mono: true },
			{ label: 'GST rate', value: p.gst_rate_label ?? formatBps(p.gst_rate_bps) },
			{ label: 'Category', value: p.product_category },
			{ label: 'Drug schedule', value: p.drug_schedule_label },
			{ label: 'Manufacturer', value: p.manufacturer },
			{ label: 'Generic name', value: p.generic_name },
			{ label: 'Composition', value: p.composition, span: 2 as const, multiline: true },
			{ label: 'Storage', value: p.storage_condition, span: 2 as const },
			{
				label: 'Sale rate per pack',
				value: p.default_sale_rate_paise > 0 ? formatMoney(p.default_sale_rate_paise) : null
			},
			{ label: 'Reorder level', value: p.reorder_level > 0 ? String(p.reorder_level) : null },
			{ label: 'Expiry alert', value: `${p.expiry_alert_threshold_days} days before` },
			{ label: 'Earliest expiry', value: p.earliest_expiry ? formatDate(p.earliest_expiry) : null }
		].filter((f) => f.value);
	}
</script>

<QueryState query={detail} noun="medicine" notFound="This medicine is no longer available to you.">
	{#snippet children(product)}
		{@const status = productStatus(product, new Date())}
		<div class="flex min-h-full flex-col" data-testid="product-detail">
			<div class="flex flex-1 flex-col gap-4 p-4">
				<header class="flex items-start gap-3">
					<div class="min-w-0 flex-1">
						<h2 class="h5 truncate" data-testid="product-title">{product.name}</h2>
						<p class="text-muted-foreground text-meta">
							{product.sku} · {product.dosage_form} · {product.pack_size}
						</p>
					</div>
					<Badge variant={status.variant}>{status.label}</Badge>
				</header>

				<DescriptionList cols={3} items={stockFigures(product)} />
				<DescriptionList items={facts(product)} />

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
								<BatchesSection {product} mode="fefo" canManage={canStock} />
							{/if}
						</Tabs.Content>
						<Tabs.Content value="all">
							{#if section === 'all'}
								<BatchesSection {product} mode="all" canManage={canStock} />
							{/if}
						</Tabs.Content>
						<Tabs.Content value="ledger">
							{#if section === 'ledger'}
								<LedgerTable list={ledger} showBatch caption="Stock ledger of this medicine" />
							{/if}
						</Tabs.Content>
					</Tabs.Root>
				{/if}
			</div>

			{#if canEdit || canStock}
				<div class="bg-card border-border sticky bottom-0 border-t px-4 py-3">
					<ActionFooter align="between" stack="none">
						{#if canEdit && product.is_active}
							<Button variant="ghost" onclick={() => deactivateDialog.show()}>Make inactive</Button>
						{:else if canEdit}
							<Button
								variant="ghost"
								loading={reactivate.isPending}
								onclick={() => reactivate.mutate({ id })}>Make active again</Button
							>
						{:else}<span></span>{/if}
						<div class="flex items-center gap-2">
							{#if canEdit}
								<Button variant="secondary" onclick={() => edit.show()}>Edit</Button>
							{/if}
							{#if canStock && product.is_active}
								<Button onclick={() => addBatch.show()}>
									<Icon icon={Plus} size="xs" /> Add batch
								</Button>
							{/if}
						</div>
					</ActionFooter>
				</div>
			{/if}
		</div>

		<ProductEditSheet bind:open={edit.open} onOpenChange={edit.onOpenChange} {product} />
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
