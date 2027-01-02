<script lang="ts">
	import LinesTable from '#lib/components/data/LinesTable.svelte';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import { Badge, Button, DescriptionList } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { formatMoney } from '#lib/utils/format.ts';
	import { priceListQuery, setPriceListActiveMutation } from '../queries';
	import { audienceText, periodText, PRICE_LIST_STATUS } from '../view-models';
	import PriceListFormSheet from './PriceListFormSheet.svelte';
	import PriceListRatesSheet from './PriceListRatesSheet.svelte';

	let { id, onCopied }: { id: string; onCopied: (listId: string) => void } = $props();

	const query = priceListQuery(() => id);
	const setActive = setPriceListActiveMutation();
	const mayWrite = $derived(session.canAny(P.ordersPriceListsWrite));
	let sheet = $state<'edit' | 'copy' | 'rates'>();
	const closeSheet = (o: boolean) => {
		if (!o) sheet = undefined;
	};
</script>

<QueryState
	{query}
	noun="price list"
	notFound="This price list doesn't exist or you don't have access."
>
	{#snippet children(priceList)}
		<DetailPane testId="price-list-detail" footer={mayWrite ? listFooter : undefined}>
			{#snippet title()}{priceList.name}{/snippet}
			{#snippet meta()}<p>{audienceText(priceList)}</p>{/snippet}
			{#snippet badge()}
				<Badge variant={PRICE_LIST_STATUS[priceList.display_status].variant}>
					{PRICE_LIST_STATUS[priceList.display_status].label}
				</Badge>
			{/snippet}

			<DescriptionList items={[{ label: 'Dates', value: periodText(priceList) }]} />
			<LinesTable
				heading="Rates"
				testId="price-list-rates"
				columns={[{ label: 'Product' }, { label: 'Rate', figure: true }]}
				rows={priceList.items.map((i) => [
					{ text: i.product_name, sub: i.sku },
					formatMoney(i.rate_paise)
				])}
			/>
		</DetailPane>

		{#snippet listFooter()}
			<Button variant="secondary" size="sm" onclick={() => (sheet = 'copy')}>Copy</Button>
			<!-- a started list is frozen: Go takes a new end date and nothing else -->
			<Button variant="secondary" size="sm" onclick={() => (sheet = 'edit')}>
				{priceList.started ? 'Set end date' : 'Edit'}
			</Button>
			{#if !priceList.started}
				<Button variant="secondary" size="sm" onclick={() => (sheet = 'rates')}>Set rates</Button>
				<Button
					size="sm"
					disabled={setActive.isPending}
					onclick={() =>
						setActive.mutate({
							id: priceList.id,
							active: priceList.status !== 'active',
							expected_version: priceList.version
						})}
				>
					{priceList.status === 'active' ? 'Withdraw' : 'Activate'}
				</Button>
			{/if}
		{/snippet}

		{#if mayWrite}
			<PriceListFormSheet
				bind:open={() => sheet === 'edit', () => {}}
				onOpenChange={closeSheet}
				{priceList}
			/>
			<PriceListFormSheet
				bind:open={() => sheet === 'copy', () => {}}
				onOpenChange={closeSheet}
				copyOf={priceList}
				onCreated={onCopied}
			/>
			<PriceListRatesSheet
				bind:open={() => sheet === 'rates', () => {}}
				onOpenChange={closeSheet}
				{priceList}
			/>
		{/if}
	{/snippet}
</QueryState>
