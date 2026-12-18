<script lang="ts">
	/**
	 * An app's Import inbox (Purchase, Stock, Payments): the rows a workbook import could not land, of the kinds that
	 * app imports, in an AppFrame beside the app's own views. To fix is the inbox (the rows open, and those waiting
	 * for another row); Resolved and Dismissed keep what became of the rest. The open row is the route's `[[id]]`
	 * (an inbox row is a business record), so a link and Back work; it opens beside the list, where it is edited,
	 * retried or dismissed (`InboxRowDetail`).
	 *
	 * The app's section nav is handed in by the route (`views`): each app builds its own (Stock's medicine lists,
	 * Payments' registers, Purchase's sections), and this page is one of its views.
	 */
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { ListPane, StatusChips, StatusListRow } from '#lib/components/data/index.ts';
	import { EmptyState } from '#lib/components/ui/index.ts';
	import { APPS } from '#lib/config/nav.ts';
	import { Inbox } from '#lib/icons/index.ts';
	import { createPaneSelection } from '#lib/hooks/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import { session } from '#lib/features/auth/index.ts';
	import { INBOX_PATHS } from '../paths';
	import { readableKinds } from '../permissions';
	import { inboxList } from '../queries';
	import type { InboxStatus } from '../schemas';
	import { INBOX_EMPTY, STATUS_CHIPS, inboxRow, type InboxApp } from '../view-models';
	import InboxRowDetail from './InboxRowDetail.svelte';

	type Props = {
		app: InboxApp;
		/** the open row (the route's id) */
		id?: string;
		/** the app's own section nav, this view among them */
		views: { items: { href: string; label: string }[]; label: string };
	};
	let { app, id, views }: Props = $props();

	// the app's own name, as its dock entry says it
	const title = $derived(APPS.find((a) => a.key === app)?.label ?? '');

	let status = $state<InboxStatus>('open');
	const rows = inboxList(
		() => readableKinds(app, (permission) => session.can(permission)),
		() => status
	);

	const pathOf = (rowId?: string) => INBOX_PATHS[app](rowId);
	// the open row is the route's id; opening and closing it are history entries (Back closes it)
	const selection = createPaneSelection('import-inbox', {
		id: () => id,
		path: (rowId) => pathOf(rowId)
	});
</script>

<svelte:head><title>Import inbox · {title} · LeadKart</title></svelte:head>
<PageHeader title="Import inbox" />

<div data-app-fit>
	<AppFrame bind:detailOpen={selection.detailOpen} detailTitle="Import row">
		{#snippet nav()}<SectionNav items={views.items} label={views.label} />{/snippet}

		{#snippet list()}
			<ListPane
				list={rows}
				{app}
				title="Import inbox"
				noun="import rows"
				testId="import-inbox-list"
				rowKey={(r) => r.id}
				empty={INBOX_EMPTY[status]}
			>
				{#snippet toolbar()}
					<StatusChips
						label="Rows"
						allLabel="To fix"
						options={[...STATUS_CHIPS]}
						value={status === 'open' ? null : status}
						onChange={(next) =>
							(status = next === 'resolved' || next === 'dismissed' ? next : 'open')}
					/>
				{/snippet}
				{#snippet row(r)}
					<StatusListRow
						row={inboxRow(r)}
						href={pathOf(r.id)}
						onclick={selection.linkClick(r.id)}
						current={r.id === id}
					/>
				{/snippet}
			</ListPane>
		{/snippet}

		{#snippet detail()}
			{#if id}
				{#key id}<InboxRowDetail {id} />{/key}
			{:else}
				<EmptyState
					icon={Inbox}
					title="Pick a row"
					description="Why it could not be imported, and how to fix it, open here."
				/>
			{/if}
		{/snippet}
	</AppFrame>
</div>
