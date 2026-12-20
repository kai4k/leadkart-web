<script lang="ts">
	/**
	 * The lead account: what the pilot allowance gives (left, used today against the day's cap, ends on, the rupee
	 * balance under paid mode) and the statement, one line per free lead or purchase, newest first. Read-only: a refused
	 * request never has a line, and the allowance changes only by a buy or by LeadKart extending it.
	 */
	import { SavedViewsMenu } from '#lib/features/saved-views/index.ts';
	import { ListToolbar, type DataTableColumn } from '#lib/components/data/index.ts';
	import { DataTable } from '#lib/components/data/data-table/index.ts';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { LoadingState } from '#lib/components/feedback/index.ts';
	import { Badge, EmptyState, Progress, StatCard } from '#lib/components/ui/index.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { createListState } from '#lib/hooks/index.ts';
	import { Wallet } from '#lib/icons/index.ts';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import { businessDay } from '#lib/utils/business-time.ts';
	import { WALLET_LIST } from '../list-config';
	import { walletEntriesList, walletQuery } from '../queries';
	import {
		allowanceBlock,
		toWallet,
		toWalletEntry,
		walletEntryParams,
		type WalletEntryRow
	} from '../view-models';
	import type { WalletEntry } from '../schemas';
	import { MARKET_NAV_LABEL, marketSectionViews } from '../views';
	import AllowanceBanner from './AllowanceBanner.svelte';

	const listState = createListState(WALLET_LIST, () => 'wallet');
	const filters = $derived(listState.filters);
	const views = $derived(marketSectionViews(session.canAny));

	const account = walletQuery();
	const wallet = $derived(account.data ? toWallet(account.data) : null);
	const block = $derived(
		account.data ? allowanceBlock(account.data, businessDay(new Date())) : null
	);
	const entries = walletEntriesList(() => walletEntryParams(filters.filters, listState.sort.value));
	// one view-model per loaded line, built once per change of the list
	const lines = $derived(new Map(entries.items.map((e) => [e.id, toWalletEntry(e)])));
	const lineOf = (e: WalletEntry): WalletEntryRow => lines.get(e.id) ?? toWalletEntry(e);
	let filtersOpen = $state(false);

	const columns: DataTableColumn<WalletEntry>[] = [
		{ id: 'at', header: 'Date', accessor: (e) => lineOf(e).at, primary: true },
		{ id: 'kind', header: 'Kind', cell: kind },
		{ id: 'lead', header: 'Lead', accessor: (e) => lineOf(e).lead || '—', hideBelow: 'md' },
		{
			id: 'list',
			header: 'List price',
			accessor: (e) => lineOf(e).listPriceText,
			align: 'end',
			hideBelow: 'lg'
		},
		{ id: 'amount', header: 'Paid', accessor: (e) => lineOf(e).amountText, align: 'end' },
		{
			id: 'balance',
			header: 'Balance',
			accessor: (e) => lineOf(e).balanceAfterText,
			align: 'end',
			hideBelow: 'lg'
		},
		{
			id: 'used',
			header: 'Allowance used',
			accessor: (e) => lineOf(e).allowanceUsedAfter,
			align: 'end',
			hideBelow: 'md'
		}
	];
</script>

{#snippet savedViews()}
	<SavedViewsMenu list={listState} />
{/snippet}

{#snippet kind(e: WalletEntry)}
	{@const r = lineOf(e)}
	<Badge variant={r.kindText === 'Free lead' ? 'success' : 'neutral'} size="sm">{r.kindText}</Badge>
{/snippet}

{#snippet empty()}
	<EmptyState
		icon={Wallet}
		title="No lead activity yet"
		description="Each free lead or purchase appears here."
	/>
{/snippet}

<AppFrame>
	{#snippet nav()}<SectionNav items={views} label={MARKET_NAV_LABEL} />{/snippet}

	{#snippet list()}
		<div class="flex flex-col gap-4 p-4" data-testid="wallet-view">
			<AllowanceBanner {wallet} {block} />
			{#if account.isPending}
				<LoadingState label="Loading your lead account" />
			{:else if wallet}
				<div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
					<StatCard
						label="Allowance left"
						value={wallet.allowanceText || '—'}
						timeframe="Right now"
						icon={Wallet}
					/>
					<StatCard
						label="Used today"
						value={wallet.usedToday}
						timeframe="Today"
						hint={wallet.capText}
					/>
					<StatCard label="Ends" value={wallet.endsOn} timeframe="Pilot" />
					{#if wallet.paid}
						<StatCard label="Balance" value={wallet.balanceText} timeframe="Right now" />
					{/if}
				</div>
				{#if wallet.meter}
					<Progress
						variant="meter"
						label="Free leads left"
						value={wallet.meter.value}
						max={wallet.meter.max}
						valueLabel={wallet.allowanceText}
					/>
				{/if}
			{/if}
			<ListToolbar
				views={savedViews}
				fields={listState.config.fields}
				urlFilters={filters}
				sort={listState.sort}
				bind:filtersOpen
			/>
			<DataTable
				{columns}
				data={entries.items}
				getRowId={(e) => e.id}
				noun="statement lines"
				caption="Lead statement"
				{empty}
				pagination={{ mode: 'cursor', list: entries }}
			/>
		</div>
	{/snippet}
</AppFrame>
