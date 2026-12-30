<script lang="ts">
	/**
	 * The storefront: an AppFrame of section nav, the cards of leads on sale and the lead beside them. The route is
	 * `/marketplace/browse/{id?}`; a lead is a business record, so its id may be in the path. Filters and sort are in the
	 * URL, the typed search is page state (the page owns the list state; its snapshot brings the search back on Back). The
	 * allowance banner sits above the cards: what the pilot gives, or why buying is closed today.
	 */
	import { SavedViewsMenu } from '#lib/features/saved-views/index.ts';
	import { resolve } from '$app/paths';
	import { ListPane, ListToolbar } from '#lib/components/data/index.ts';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import type { BulkAction } from '#lib/components/data/BulkActionBar.svelte';
	import { createBulkSelection } from '#lib/hooks/use-bulk-selection.svelte.ts';
	import { Button, EmptyState, toast } from '#lib/components/ui/index.ts';
	import { offers } from '#lib/api/impersonation-offered-actions.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import {
		createPaneSelection,
		listQuery,
		type ListState,
		type PageFiltersBase
	} from '#lib/hooks/index.ts';
	import { Icon, ShoppingCart, Store } from '#lib/icons/index.ts';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import { SEARCH_MAX } from '#lib/utils/search-text.ts';
	import { createCart } from '../cart.svelte';
	import type { MarketplaceUrlFilters } from '../filter-fields';
	import { browseList, walletQuery } from '../queries';
	import { CART_MAX } from '#lib/utils/marketplace-cart-storage.ts';
	import { businessDay } from '#lib/utils/business-time.ts';
	import {
		allowanceBlock,
		browseParams,
		toLeadCard,
		toWallet,
		type LeadCard as LeadCardView
	} from '../view-models';
	import { MARKET_NAV_LABEL, marketSectionViews } from '../views';
	import AllowanceBanner from './AllowanceBanner.svelte';
	import LeadCard from './LeadCard.svelte';
	import LeadDetail from './LeadDetail.svelte';

	let {
		id,
		listState
	}: {
		id?: string;
		listState: ListState<MarketplaceUrlFilters, PageFiltersBase>;
	} = $props();

	const now = $derived(new Date());
	const filters = $derived(listState.filters);
	const search = $derived(listState.search);
	const views = $derived(marketSectionViews(session.canAny));

	const leads = browseList(
		() => browseParams(filters.filters, search.value, listState.sort.value),
		() => true
	);
	const wallet = walletQuery(() => session.canAny(P.marketplaceWalletRead));
	const walletView = $derived(wallet.data ? toWallet(wallet.data) : null);
	// Go's own answer for the day: the page's `account_block`, the wallet's when the page has none yet
	const block = $derived(
		leads.meta?.block ?? (wallet.data ? allowanceBlock(wallet.data, businessDay(now)) : null)
	);
	const allowanceAfter = $derived(
		wallet.data && wallet.data.allowance_total !== null && wallet.data.allowance_left !== null
			? `${Math.max(wallet.data.allowance_left - 1, 0)} of ${wallet.data.allowance_total} left after this`
			: undefined
	);

	let filtersOpen = $state(false);

	// the cart: leads ticked in the list go into it through the list's one bulk bar; Checkout buys them (Task 10)
	const canBuy = $derived(
		session.canAny(P.marketplaceLeadsPurchase) &&
			offers(session.capabilities, 'POST /v1/marketplace/purchases') &&
			offers(session.capabilities, 'POST /v1/marketplace/checkouts')
	);
	const cart = createCart(() => session.principal?.tenantId ?? '');
	const picked = createBulkSelection<{ id: string }>(() => listState.scopeKey);
	let cartOpen = $state(false);
	const loadCartSheet = () => import('./CartSheet.svelte');
	function addPicked() {
		const { added, left } = cart.add([...picked.selected]);
		picked.clear();
		if (left > 0) toast.error(`The cart holds ${CART_MAX} leads at most. ${left} not added.`);
		else toast.success(`Added ${added} to your cart.`);
	}
	const bulkActions = $derived<BulkAction[]>(
		canBuy
			? [
					{
						id: 'cart',
						label: 'Add to cart',
						shortLabel: 'Add to cart',
						icon: ShoppingCart,
						onClick: addPicked
					}
				]
			: []
	);
	const listPath = $derived(
		resolve('/(app)/marketplace/[view=marketview]/[[id=uuid]]', { view: 'browse' })
	);
	const openPath = (leadId: string) =>
		`${resolve('/(app)/marketplace/[view=marketview]/[[id=uuid]]', { view: 'browse', id: leadId })}${listQuery()}`;
	const selection = createPaneSelection('lead', {
		id: () => id,
		path: (leadId) => (leadId ? openPath(leadId) : `${listPath}${listQuery()}`)
	});
	const card = (lead: (typeof leads.items)[number]): LeadCardView => toLeadCard(lead, now);

	function clearFilters() {
		filters.clearAll();
		search.value = '';
	}
</script>

{#snippet savedViews()}
	<SavedViewsMenu list={listState} />
{/snippet}

<AppFrame bind:detailOpen={selection.detailOpen} detailTitle="Lead">
	{#snippet nav()}<SectionNav items={views} label={MARKET_NAV_LABEL} />{/snippet}

	{#snippet list()}
		<ListPane
			list={leads}
			app="marketplace"
			title="Browse leads"
			noun="leads"
			testId="marketplace-list"
			selection={bulkActions.length > 0 ? picked : undefined}
			{bulkActions}
			rowKey={(l) => l.id}
			empty={filters.hasActive || search.value !== ''
				? {
						title: 'No lead matches',
						description: 'Try a different filter.',
						clear: clearFilters
					}
				: block
					? {
							title: 'Nothing to show',
							description: 'Leads you can buy show up here once your allowance is open.'
						}
					: {
							title: 'No leads on sale right now',
							description: 'New verified leads appear here as they are approved.'
						}}
		>
			{#snippet action()}
				{#if canBuy}
					<Button
						size="sm"
						variant="secondary"
						onclick={() => (cartOpen = true)}
						data-testid="cart-button"
					>
						<Icon icon={ShoppingCart} size="xs" /> Cart ({cart.count})
					</Button>
				{/if}
			{/snippet}
			{#snippet toolbar()}
				<AllowanceBanner wallet={walletView} {block} />
				<ListToolbar
					views={savedViews}
					search={{
						value: search.value,
						onSearch: (q) => (search.value = q),
						label: 'Search leads by place',
						placeholder: 'Search by place',
						maxlength: SEARCH_MAX
					}}
					fields={listState.config.fields}
					urlFilters={filters}
					sort={listState.sort}
					bind:filtersOpen
				/>
			{/snippet}
			{#snippet row(lead)}
				{@const c = card(lead)}
				<LeadCard
					card={c}
					href={openPath(c.id)}
					onclick={selection.linkClick(c.id)}
					current={c.id === id}
				/>
			{/snippet}
		</ListPane>
	{/snippet}

	{#snippet detail()}
		{#if id}
			{#key id}<LeadDetail {id} {block} {allowanceAfter} />{/key}
		{:else}
			<EmptyState
				icon={Store}
				title="Pick a lead"
				description="Its price, slots and verification history open here."
			/>
		{/if}
	{/snippet}
</AppFrame>

{#if canBuy}
	<LazyComponent
		load={loadCartSheet}
		when={cartOpen}
		onerror={() => (cartOpen = false)}
		props={{
			open: cartOpen,
			onOpenChange: (o: boolean) => (cartOpen = o),
			cart,
			block,
			allowanceLeft: wallet.data?.allowance_left ?? null
		}}
	/>
{/if}
