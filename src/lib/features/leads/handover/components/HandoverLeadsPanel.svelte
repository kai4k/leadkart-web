<script lang="ts">
	import { Badge } from '#lib/components/ui/index.ts';
	import type { DataTableColumn } from '#lib/components/data/index.ts';
	import HandoverPanel from '#lib/components/data/HandoverPanel.svelte';
	import { ACTION, session } from '#lib/features/auth/index.ts';
	import { relativeTime } from '#lib/utils/format.ts';
	import { handoverLeadsInfiniteQuery, handoverSummaryQuery } from '../queries';
	import { handoverWaiting } from '../view-models';
	import type { HandoverLead } from '../schemas';
	import HandoverDialog from '#lib/components/data/HandoverDialog.svelte';
	import { leadHandover } from '../config';

	/**
	 * HandoverLeadsPanel: a leaver's leads (ADR 0076 L3-L6), with what is waiting (by stage, pending reminders).
	 * The panel and the dialog are the shared handover ones; this is the lead data and wording.
	 */
	type Props = { membershipId: string; name: string };
	let { membershipId, name }: Props = $props();

	const list = handoverLeadsInfiniteQuery(() => membershipId);
	const summary = handoverSummaryQuery(() => membershipId);

	const waiting = $derived(summary.data ? handoverWaiting(summary.data) : null);

	const columns: DataTableColumn<HandoverLead>[] = [
		{ id: 'name', header: 'Lead', accessor: (l) => l.contact_name, primary: true },
		{ id: 'stage', header: 'Stage', accessor: (l) => l.stage, cell: stageCell },
		{
			id: 'place',
			header: 'Place',
			accessor: (l) => [l.city, l.state].filter(Boolean).join(', '),
			hideBelow: 'md'
		},
		{
			id: 'since',
			header: 'Assigned',
			accessor: (l) => (l.assigned_at ? relativeTime(l.assigned_at) : '—'),
			hideBelow: 'lg'
		}
	];
</script>

{#snippet stageCell(lead: HandoverLead)}
	<Badge variant="neutral" size="sm">{lead.stage}</Badge>
{/snippet}

<HandoverPanel
	{list}
	{columns}
	resetKey={membershipId}
	noun="leads"
	{name}
	rowLabel={(l) => l.contact_name}
	{waiting}
	mayAssign={session.canAny(...ACTION.leadAssign)}
>
	{#snippet dialog({ open, onOpenChange, ids })}
		<HandoverDialog
			{open}
			{onOpenChange}
			config={leadHandover}
			fromMembershipId={membershipId}
			fromName={name}
			{ids}
			rows={list.items}
		/>
	{/snippet}
</HandoverPanel>
