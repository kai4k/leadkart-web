<script lang="ts">
	import { QueryState } from '#lib/components/feedback/index.ts';
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import { Badge, Button, DescriptionList } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { schemeQuery, setSchemeActiveMutation } from '../queries';
	import { offerText, periodText, SCHEME_STATUS } from '../view-models';
	import SchemeFormSheet from './SchemeFormSheet.svelte';

	let { id }: { id: string } = $props();

	const query = schemeQuery(() => id);
	const setActive = setSchemeActiveMutation();
	const mayManage = $derived(session.canAny(P.ordersSchemesManage));
	let editing = $state(false);
</script>

<QueryState {query} noun="scheme" notFound="This scheme doesn't exist or you don't have access.">
	{#snippet children(scheme)}
		<DetailPane testId="scheme-detail" footer={mayManage ? schemeFooter : undefined}>
			{#snippet title()}{scheme.name}{/snippet}
			{#snippet meta()}<p>{offerText(scheme)}</p>{/snippet}
			{#snippet badge()}
				<Badge variant={SCHEME_STATUS[scheme.display_status].variant}>
					{SCHEME_STATUS[scheme.display_status].label}
				</Badge>
			{/snippet}

			<DescriptionList
				items={[
					{ label: 'Product', value: `${scheme.product_name} (${scheme.sku})` },
					{ label: 'Dates', value: periodText(scheme) },
					{
						label: 'Customers',
						value:
							scheme.applies_to === 'all'
								? 'All customers'
								: [
										...scheme.customers.map((c) => c.name),
										...(scheme.customers_hidden > 0
											? [`${scheme.customers_hidden} more you cannot see`]
											: [])
									].join(', ')
					}
				]}
			/>
		</DetailPane>

		{#snippet schemeFooter()}
			<Button
				variant="secondary"
				size="sm"
				disabled={setActive.isPending}
				onclick={() => setActive.mutate({ id: scheme.id, active: scheme.status !== 'active' })}
			>
				{scheme.status === 'active' ? 'Deactivate' : 'Activate'}
			</Button>
			<!-- an edit replaces the whole customer list, so someone who cannot see them all may not send it -->
			{#if scheme.customers_hidden === 0}
				<Button size="sm" onclick={() => (editing = true)}>Edit</Button>
			{/if}
		{/snippet}

		{#if mayManage}
			<SchemeFormSheet bind:open={editing} onOpenChange={(o) => (editing = o)} {scheme} />
		{/if}
	{/snippet}
</QueryState>
