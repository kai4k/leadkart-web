<script lang="ts">
	/**
	 * The Dispatch app: an AppFrame of section nav (All notes, then each status a note walks), the newest-first list of
	 * the consignment notes in the caller's orders scope (dispatch and accounts roles see all of them) and the open note
	 * beside it. The route is `/dispatch/{view}/{id?}`; each view is Go's `?status=`. A note is made when its order is
	 * packed, so the app has no create action.
	 */
	import { _ } from 'svelte-i18n';
	import { resolve } from '$app/paths';
	import { ListPane, ListRow } from '#lib/components/data/index.ts';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { Badge, EmptyState } from '#lib/components/ui/index.ts';
	import { createPaneSelection } from '#lib/hooks/index.ts';
	import { Truck } from '#lib/icons/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import { formatDate } from '#lib/utils/format.ts';
	import { consignmentNotesList } from '../queries';
	import {
		DISPATCH_EMPTY,
		DISPATCH_VIEWS,
		dispatchViewStatus,
		noteRow,
		type DispatchView
	} from '../view-models';
	import ConsignmentNoteDetail from './ConsignmentNoteDetail.svelte';

	let { view, id }: { view: DispatchView; id?: string } = $props();

	const notes = consignmentNotesList(() => dispatchViewStatus(view));

	const pathOf = (v: DispatchView, noteId?: string) =>
		resolve('/(app)/dispatch/[view=dispatchview]/[[id=uuid]]', { view: v, id: noteId });
	const views = DISPATCH_VIEWS.map((v) => ({ href: pathOf(v.id), label: v.label }));
	const title = $derived(DISPATCH_VIEWS.find((v) => v.id === view)?.label ?? 'All notes');
	// the open note is the route's id; opening and closing it are history entries (Back closes it)
	const selection = createPaneSelection('consignment-note', {
		id: () => id,
		path: (noteId) => pathOf(view, noteId)
	});
</script>

<svelte:head><title>{$_('pages.dispatch.title')} · LeadKart</title></svelte:head>
<PageHeader title={$_('pages.dispatch.title')} />

<div data-app-fit>
	<AppFrame bind:detailOpen={selection.detailOpen} detailTitle={$_('pages.consignmentNote.title')}>
		{#snippet nav()}<SectionNav items={views} label="Dispatch views" />{/snippet}

		{#snippet list()}
			<ListPane
				list={notes}
				app="dispatch"
				{title}
				noun="consignment notes"
				testId="consignment-notes-list"
				rowKey={(n) => n.id}
				empty={DISPATCH_EMPTY[view]}
			>
				{#snippet row(note)}
					{@const r = noteRow(note)}
					<ListRow
						href={pathOf(view, r.id)}
						onclick={selection.linkClick(r.id)}
						current={r.id === id}
					>
						{#snippet title()}{r.title}{/snippet}
						{#snippet sub()}{r.sub}{/snippet}
						{#snippet meta()}{formatDate(r.createdAt)}{/snippet}
						{#snippet amount()}<Badge variant={r.statusVariant} size="sm">
								{r.statusLabel}
							</Badge>{/snippet}
					</ListRow>
				{/snippet}
			</ListPane>
		{/snippet}

		{#snippet detail()}
			{#if id}
				{#key id}<ConsignmentNoteDetail {id} />{/key}
			{:else}
				<EmptyState
					icon={Truck}
					title="Pick a consignment note"
					description="Its shipment, progress and next step open here."
				/>
			{/if}
		{/snippet}
	</AppFrame>
</div>
