<script lang="ts">
	/**
	 * The Schemes screen of the Orders app (x+y free quantity), and one scheme beside it. Status is in the URL; the
	 * typed name is page state. A person with `orders.schemes.manage` makes and changes them.
	 */
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { ListPane, ListRow, ListToolbar, StatusChips } from '#lib/components/data/index.ts';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { Badge, Button, EmptyState } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { orderSectionViews } from '#lib/features/orders/index.ts';
	import { createPaneSelection, createUrlFilters, listQuery } from '#lib/hooks/index.ts';
	import { Icon, Plus, Tag } from '#lib/icons/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import { SEARCH_MAX } from '#lib/utils/search-text.ts';
	import { schemesList } from '../queries';
	import {
		audienceText,
		isSchemeStatus,
		offerText,
		periodText,
		SCHEME_STATUS
	} from '../view-models';
	import SchemeDetail from './SchemeDetail.svelte';
	import SchemeFormSheet from './SchemeFormSheet.svelte';

	let { id }: { id?: string } = $props();

	const filters = createUrlFilters<{ status: string | undefined }>(
		{ status: { type: 'string', label: 'Status' } },
		{ accept: { status: isSchemeStatus } }
	);
	const status = $derived(filters.filters.status);
	// the chips' value (the toolbar's `status` snippet shadows the name inside it)
	const statusValue = $derived(status ?? null);
	let search = $state('');
	const schemes = schemesList(() => ({
		status: isSchemeStatus(status) ? status : undefined,
		q: search || undefined
	}));
	const statusOptions = Object.entries(SCHEME_STATUS).map(([value, s]) => ({
		value,
		label: s.label
	}));

	const openPath = (schemeId?: string) =>
		`${resolve('/(app)/orders/[kind=orderkind]/[[id=uuid]]', { kind: 'schemes', id: schemeId })}${listQuery()}`;
	const selection = createPaneSelection('scheme', { id: () => id, path: openPath });
	const mayManage = $derived(session.canAny(P.ordersSchemesManage));
	let creating = $state(false);

	function openCreated(schemeId: string): void {
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- openPath resolves it
		void goto(openPath(schemeId)); // not-a-guard: opens the scheme just created
	}
</script>

<svelte:head><title>Schemes · LeadKart</title></svelte:head>
<PageHeader title="Schemes">
	{#snippet actions()}
		{#if mayManage}
			<Button size="sm" onclick={() => (creating = true)}>
				<Icon icon={Plus} size="xs" /> New scheme
			</Button>
		{/if}
	{/snippet}
</PageHeader>

<div data-app-fit>
	<AppFrame bind:detailOpen={selection.detailOpen} detailTitle="Scheme">
		{#snippet nav()}<SectionNav items={orderSectionViews()} label="Orders views" />{/snippet}

		{#snippet list()}
			<ListPane
				list={schemes}
				app="orders"
				title="Schemes"
				noun="schemes"
				testId="schemes-list"
				rowKey={(s) => s.id}
				empty={status || search
					? { title: 'No scheme matches', description: 'Try another name or status.' }
					: { title: 'No schemes yet', description: 'Free quantity offers show here.' }}
			>
				{#snippet toolbar()}
					<ListToolbar
						search={{
							value: search,
							onSearch: (q) => (search = q),
							label: 'Search schemes by name',
							placeholder: 'Search by name',
							maxlength: SEARCH_MAX
						}}
					>
						{#snippet status()}
							<StatusChips
								label="Filter schemes by status"
								options={statusOptions}
								value={statusValue}
								onChange={(v) => filters.setFilter('status', v ?? undefined)}
							/>
						{/snippet}
					</ListToolbar>
				{/snippet}
				{#snippet row(scheme)}
					<ListRow
						href={openPath(scheme.id)}
						onclick={selection.linkClick(scheme.id)}
						current={scheme.id === id}
					>
						{#snippet title()}{scheme.name}{/snippet}
						{#snippet sub()}{scheme.product_name} · {offerText(scheme)}{/snippet}
						{#snippet meta()}{periodText(scheme)} · {audienceText(scheme)}{/snippet}
						{#snippet amount()}
							<Badge variant={SCHEME_STATUS[scheme.display_status].variant} size="sm">
								{SCHEME_STATUS[scheme.display_status].label}
							</Badge>
						{/snippet}
					</ListRow>
				{/snippet}
			</ListPane>
		{/snippet}

		{#snippet detail()}
			{#if id}
				{#key id}<SchemeDetail {id} />{/key}
			{:else}
				<EmptyState
					icon={Tag}
					title="Pick a scheme"
					description="Its offer, dates and customers open here."
				/>
			{/if}
		{/snippet}
	</AppFrame>
</div>

{#if mayManage}
	<SchemeFormSheet
		bind:open={creating}
		onOpenChange={(o) => (creating = o)}
		onCreated={openCreated}
	/>
{/if}
