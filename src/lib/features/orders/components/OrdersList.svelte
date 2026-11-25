<script lang="ts">
	import { confirmLeave } from '#lib/hooks/use-leave-guard.svelte.ts';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import {
		ResourceListPage,
		filterAccept,
		type FilterBarField,
		type BulkAction
	} from '#lib/components/data/index.ts';
	import { Badge, DataTable, EmptyState, type DataTableColumn } from '#lib/components/ui/index.ts';
	import { Plus, ShoppingCart, Trash2, X } from '#lib/icons/index.ts';
	import type { Component } from 'svelte';
	import {
		createBulkSelection,
		createSavedViews,
		createUrlFilters,
		filtersScopeKey
	} from '#lib/hooks/index.ts';
	import { ordersInfiniteQuery, bulkOrderActionMutation } from '#lib/features/orders/queries.ts';
	import {
		orderListBadge,
		orderListRow,
		shortDate,
		type OrderListRow
	} from '#lib/features/orders/view-models.ts';
	import { orderFilterFields, type OrderListFilters } from './OrderFilters.svelte';
	import type { OrderState } from '#lib/features/orders/schemas.ts';
	import { getListErrorMessage } from '#lib/api/error-messages.ts';
	import { stoppedEarly } from '#lib/api/pagination.ts';

	// ── URL state ────────────────────────────────────────────────────
	// a status that is no status and a date that is no date (a hand-edited link) are read as absent
	const urlFilters = createUrlFilters<OrderListFilters>(
		{
			status: { type: 'string', label: 'Status' },
			customer_lead_id: { type: 'string', label: 'Customer' },
			placed_from: { type: 'string', label: 'Placed from' },
			placed_to: { type: 'string', label: 'Placed to' }
		},
		{ accept: filterAccept(orderFilterFields) }
	);

	// Go filters by ONE state, so each view is one state (or none).
	const savedViews = createSavedViews<OrderListFilters>(
		[
			{ id: 'all', label: 'All', filters: { status: undefined } },
			{
				id: 'awaiting_payment',
				label: 'Awaiting payment',
				filters: { status: 'quotation_approved' }
			},
			{ id: 'confirmed', label: 'Confirmed', filters: { status: 'confirmed' } },
			{ id: 'shipped', label: 'Shipped', filters: { status: 'dispatched' } },
			{ id: 'delivered', label: 'Delivered', filters: { status: 'delivered' } },
			{ id: 'cancelled', label: 'Cancelled', filters: { status: 'cancelled' } }
		],
		urlFilters
	);

	// cleared when the filters change: a bulk action must not reach rows that are no longer shown.
	const selection = createBulkSelection<OrderListRow>(() => filtersScopeKey(urlFilters.filters));

	// ── Query ────────────────────────────────────────────────────────
	const listQuery = ordersInfiniteQuery(() => {
		const f = urlFilters.filters;
		return {
			status: typeof f.status === 'string' && f.status ? (f.status as OrderState) : undefined,
			customer_lead_id:
				typeof f.customer_lead_id === 'string' && f.customer_lead_id
					? f.customer_lead_id
					: undefined,
			placed_from: typeof f.placed_from === 'string' && f.placed_from ? f.placed_from : undefined,
			placed_to: typeof f.placed_to === 'string' && f.placed_to ? f.placed_to : undefined
		};
	});

	const orders: OrderListRow[] = $derived(
		listQuery.data ? listQuery.data.pages.flatMap((p) => p.items.map(orderListRow)) : []
	);
	const tableState = $derived(
		listQuery.isPending ? 'loading' : listQuery.isError ? 'error' : 'ready'
	);

	function openDetail(o: OrderListRow) {
		if (confirmLeave()) goto(resolve('/(app)/orders/[id]', { id: o.id }));
	}

	// ── Bulk actions ─────────────────────────────────────────────────
	const bulkM = bulkOrderActionMutation();
	/** One bulk call; a failure is toasted by the mutation layer, so the selection clears either way. */
	async function runBulk(vars: Parameters<typeof bulkM.mutateAsync>[0]) {
		await bulkM.mutateAsync(vars).catch(() => undefined);
		selection.clear();
	}

	const bulkActions: BulkAction[] = [
		{
			id: 'delete_drafts',
			label: 'Delete drafts',
			icon: Trash2 as unknown as Component,
			variant: 'danger',
			confirm: {
				title: 'Delete selected drafts',
				description: 'Only quotation drafts will be deleted; others are skipped.',
				confirmLabel: 'Delete drafts'
			},
			onClick: async () => {
				await runBulk({ ids: Array.from(selection.selected), action: 'delete_drafts' });
			}
		},
		{
			id: 'cancel',
			label: 'Cancel selected',
			icon: X as unknown as Component,
			variant: 'danger',
			confirm: {
				title: 'Cancel selected orders',
				description: 'Cancellation triggers stock unreserve + credit notes per cancelled invoice.',
				confirmLabel: 'Cancel orders'
			},
			onClick: async () => {
				await runBulk({
					ids: Array.from(selection.selected),
					action: 'cancel',
					reason: 'Bulk cancel'
				});
			}
		}
	];

	// ── Table columns ────────────────────────────────────────────────
	// Go's list is always newest first, so no column sorts.
	const columns: DataTableColumn<OrderListRow>[] = [
		{
			id: 'select',
			header: '',
			class: 'w-10',
			selectLabel: (o) => `Select ${o.ref}`
		},
		{ id: 'order_number', header: 'Order', accessor: 'ref' },
		{
			id: 'placed_at',
			header: 'Created',
			accessor: (r) => shortDate(r.createdAt),
			hideBelow: 'md'
		},
		{ id: 'customer', header: 'Customer', accessor: 'customerRef' },
		{ id: 'items', header: 'Items', accessor: 'itemsLabel', hideBelow: 'lg' },
		{ id: 'total', header: 'Total', accessor: 'total', class: 'text-end tabular-nums' },
		{
			id: 'status',
			header: 'Status',
			accessor: (r) => orderListBadge(r.state).label,
			cell: statusCell
		}
	];

	// ── Filter config ────────────────────────────────────────────────
	const filterConfig: FilterBarField[] = orderFilterFields;

	const listErrorCopy = $derived(getListErrorMessage(listQuery.error, 'orders'));
</script>

<!--
	OrdersList — page-level composition of the foundation primitives:
	  - ResourceListPage shell (title, toolbar, tabs, filters, bulk bar)
	  - DataTable rendering the list rows (server-paginated)
	  - useUrlFilters as the source of truth for filter state
	  - useSavedViews for canned view tabs
	  - useBulkSelection for the bulk-action bar
-->

{#snippet statusCell(row: OrderListRow)}
	<Badge variant={orderListBadge(row.state).variant}>{orderListBadge(row.state).label}</Badge>
{/snippet}

{#snippet emptyState()}
	<EmptyState
		icon={ShoppingCart}
		title="No orders yet"
		description="Create a quotation when a CRM lead asks for one."
	/>
{/snippet}

{#snippet footer()}
	{#if listQuery.isFetchingNextPage}
		<p class="caption text-muted-foreground py-4 text-center" aria-live="polite">Loading more…</p>
	{:else if stoppedEarly(listQuery.data?.pages.at(-1), listQuery.hasNextPage)}
		<p class="caption text-muted-foreground py-4 text-center">Couldn't load more results.</p>
	{:else if !listQuery.hasNextPage && orders.length > 0}
		<p class="caption text-subtle-foreground py-4 text-center">End of results</p>
	{/if}
{/snippet}

<ResourceListPage
	title="Orders"
	subtitle="Quotation → confirmed → dispatched → delivered. State-machine driven."
	primaryAction={{
		label: 'New quotation',
		icon: Plus as unknown as Component,
		onClick: () => {
			if (confirmLeave()) goto(resolve('orders/new'));
		}
	}}
	{savedViews}
	filters={{ config: filterConfig, instance: urlFilters }}
	bulk={{ selection, actions: bulkActions }}
	{footer}
>
	<DataTable.Root
		{columns}
		rows={orders}
		rowKey={(r: OrderListRow) => r.id}
		state={orders.length === 0 && tableState === 'ready' ? 'empty' : tableState}
		error={listErrorCopy}
		onRowClick={openDetail}
		{selection}
		{emptyState}
	/>
</ResourceListPage>
