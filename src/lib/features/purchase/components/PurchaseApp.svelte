<script lang="ts">
	/**
	 * The Purchase app: an AppFrame of section nav (Orders, Goods in, Bills, Payables, Payments, Returns, Suppliers,
	 * Packing material, Job work: each only for a person who may read it), the newest-first list of the open section and
	 * the record beside it. The route is `/purchase/{section}/{id?}`. Each section has one create action, shown only to a
	 * person who may do it; a section with a summary (Payables, Job work) shows it in the record pane until a record is
	 * opened. How a section's list and record work is its entry in `sections.ts`; this component is the frame over them.
	 */
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import type { ResolvedPathname } from '$app/types';
	import { ListPane, ListRow } from '#lib/components/data/index.ts';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { Badge, Button, EmptyState } from '#lib/components/ui/index.ts';
	import { NAV_ROUTES, canSee } from '#lib/config/nav.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { createPaneSelection } from '#lib/hooks/index.ts';
	import { Icon, Plus, ShoppingBag } from '#lib/icons/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import { sectionRows } from '../queries';
	import { SECTIONS, sectionMeta, type PurchaseRowVm, type PurchaseSection } from '../view-models';
	import { SECTION_VIEWS } from './sections';

	let { section, id }: { section: PurchaseSection; id?: string } = $props();

	const meta = $derived(sectionMeta(section));
	const view = $derived(SECTION_VIEWS[section]);
	// a section this person may not read (a typed link) is the same answer as one that does not exist
	const readable = $derived(
		SECTIONS.filter((s) => canSee(session.capabilities, NAV_ROUTES[s.navKey]))
	);
	const available = $derived(readable.some((s) => s.id === section));
	const mayCreate = $derived(Boolean(view.create && session.canAny(view.create.permission)));

	// the list is built for the section the page opened on; each section is its own route, so it is rebuilt with the page
	// svelte-ignore state_referenced_locally
	const rows = sectionRows[section]();

	const PATHS: Record<PurchaseSection, (recordId?: string) => string> = {
		orders: (r) => resolve('/(app)/purchase/orders/[[id=uuid]]', { id: r }),
		receipts: (r) => resolve('/(app)/purchase/receipts/[[id=uuid]]', { id: r }),
		bills: (r) => resolve('/(app)/purchase/bills/[[id=uuid]]', { id: r }),
		payables: (r) => resolve('/(app)/purchase/payables/[[id=uuid]]', { id: r }),
		payments: (r) => resolve('/(app)/purchase/payments/[[id=uuid]]', { id: r }),
		returns: (r) => resolve('/(app)/purchase/returns/[[id=uuid]]', { id: r }),
		suppliers: (r) => resolve('/(app)/purchase/suppliers/[[id=uuid]]', { id: r }),
		materials: (r) => resolve('/(app)/purchase/materials/[[id=uuid]]', { id: r }),
		'job-work': (r) => resolve('/(app)/purchase/job-work/[[id=uuid]]', { id: r })
	};

	// the open record is the route's id; opening and closing it are history entries (Back closes it)
	const selection = createPaneSelection('purchase-record', {
		id: () => id,
		path: (recordId) => PATHS[section](recordId)
	});

	// "New purchase order" from the New menu lands here with ?new=1
	let creating = $state(page.url.searchParams.get('new') === '1');

	function created(recordId: string) {
		// not-a-guard: opens the record that was just made
		void goto(PATHS[view.create?.opens ?? section](recordId) as ResolvedPathname);
	}
</script>

<svelte:head><title>{meta.label} · Purchase · LeadKart</title></svelte:head>
<PageHeader title="Purchase" />

{#snippet newRecord()}
	{#if mayCreate && view.create}
		<Button size="sm" onclick={() => (creating = true)}>
			<Icon icon={Plus} size="xs" />
			{view.create.label}
		</Button>
	{/if}
{/snippet}

{#snippet recordRow(r: PurchaseRowVm)}
	<ListRow href={PATHS[section](r.id)} onclick={selection.linkClick(r.id)} current={r.id === id}>
		{#snippet title()}{r.title}{/snippet}
		{#snippet sub()}{r.sub}{/snippet}
		{#snippet meta()}{r.meta}{/snippet}
		{#snippet amount()}
			<span class="flex flex-col items-end gap-0.5">
				{#if r.amount}<span class="tabular-nums">{r.amount}</span>{/if}
				<Badge variant={r.badge.variant} size="sm">{r.badge.label}</Badge>
			</span>
		{/snippet}
	</ListRow>
{/snippet}

<div data-app-fit>
	{#if !available}
		<EmptyState
			icon={ShoppingBag}
			title="This list isn't available"
			description="Pick another list of Purchase from the section menu."
		/>
	{:else}
		<AppFrame bind:detailOpen={selection.detailOpen} detailTitle={meta.record}>
			{#snippet nav()}
				<SectionNav
					items={readable.map((s) => ({ href: PATHS[s.id](), label: s.label }))}
					label="Purchase sections"
				/>
			{/snippet}

			{#snippet list()}
				<ListPane
					list={rows}
					app="purchase"
					title={meta.label}
					noun={meta.noun}
					testId="purchase-list"
					rowKey={(r) => r.id}
					action={newRecord}
					empty={meta.empty}
				>
					{#snippet row(r)}{@render recordRow(r)}{/snippet}
				</ListPane>
			{/snippet}

			{#snippet detail()}
				{#if id}
					{#key `${section}:${id}`}
						<view.Detail {id} />
					{/key}
				{:else if view.Overview}
					<view.Overview />
				{:else}
					<EmptyState
						icon={ShoppingBag}
						title={meta.pick.title}
						description={meta.pick.description}
					/>
				{/if}
			{/snippet}
		</AppFrame>
	{/if}
</div>

{#if view.create}
	<view.create.Sheet
		bind:open={creating}
		onOpenChange={(o) => (creating = o)}
		onCreated={created}
	/>
{/if}
