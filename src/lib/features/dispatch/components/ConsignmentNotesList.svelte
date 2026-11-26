<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { resolve } from '$app/paths';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import { Badge, EmptyState } from '#lib/components/ui/index.ts';
	import { Truck } from '#lib/icons/index.ts';
	import { StatusChips, type DataTableColumn } from '#lib/components/data/index.ts';
	import { DataTable } from '#lib/components/data/data-table/index.ts';
	import { useUrlTab } from '#lib/hooks/index.ts';
	import { formatDate } from '#lib/utils/format.ts';
	import { consignmentNotesList } from '../queries';
	import { CONSIGNMENT_STATUSES, type ConsignmentNote, type ConsignmentStatus } from '../schemas';
	import { consignmentStatus, formatWeight } from '../view-models';

	/**
	 * ConsignmentNotesList: the notes in the caller's orders scope (dispatch and accounts roles see all of them),
	 * newest first, narrowed by status. The status is the URL (`?status=`): a typo is "All", not a 400.
	 */
	const ALL = 'all';
	const tab = useUrlTab(ALL, [ALL, ...CONSIGNMENT_STATUSES], 'status');
	const status = $derived(tab.value === ALL ? undefined : (tab.value as ConsignmentStatus));

	const list = consignmentNotesList(() => status);

	const columns: DataTableColumn<ConsignmentNote>[] = [
		{
			id: 'carrier',
			header: 'Carrier',
			accessor: (n) => n.carrier_name,
			primary: true
		},
		{
			id: 'status',
			header: 'Status',
			accessor: (n) => n.status,
			cell: statusCell
		},
		{
			id: 'docket',
			header: 'Docket',
			accessor: (n) => n.docket_number ?? '—',
			hideBelow: 'md'
		},
		{
			id: 'load',
			header: 'Load',
			accessor: (n) =>
				`${n.box_count} ${n.box_count === 1 ? 'box' : 'boxes'} · ${formatWeight(n.weight_grams)}`,
			hideBelow: 'lg'
		},
		{
			id: 'expected',
			header: 'Expected',
			accessor: (n) => (n.expected_delivery_at ? formatDate(n.expected_delivery_at) : '—'),
			hideBelow: 'lg'
		},
		{
			id: 'created',
			header: 'Created',
			accessor: (n) => formatDate(n.created_at),
			hideBelow: 'md'
		}
	];
</script>

{#snippet statusCell(note: ConsignmentNote)}
	{@const s = consignmentStatus(note.status)}
	<Badge variant={s.variant} size="sm">{s.label}</Badge>
{/snippet}

{#snippet empty()}
	<EmptyState
		icon={Truck}
		title={status ? 'No consignment notes in this status' : 'No consignment notes yet'}
		description={status
			? 'Try another status.'
			: 'A note appears here when an order is packed and waits to be dispatched.'}
	/>
{/snippet}

<div class="stack stack-relaxed">
	<PageHeader title={$_('pages.dispatch.title')} description={$_('pages.dispatch.description')} />

	<StatusChips
		label="Filter by status"
		options={CONSIGNMENT_STATUSES.map((s) => ({ value: s, label: consignmentStatus(s).label }))}
		value={status ?? null}
		onChange={(v) => tab.set(v ?? ALL)}
	/>

	<DataTable
		{columns}
		data={list.items}
		getRowId={(n) => n.id}
		rowHref={(n) => resolve('/(app)/dispatch/[id=uuid]', { id: n.id })}
		noun="consignment notes"
		caption="Consignment notes"
		{empty}
		pagination={{ mode: 'cursor', list }}
	/>
</div>
