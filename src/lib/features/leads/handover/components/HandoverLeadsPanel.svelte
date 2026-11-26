<script lang="ts">
	import { Badge, Button, Card, EmptyState } from '#lib/components/ui/index.ts';
	import { Inbox, Icon, Users } from '#lib/icons/index.ts';
	import { createBulkSelection, createDialogState } from '#lib/hooks/index.ts';
	import type { DataTableColumn } from '#lib/components/data/index.ts';
	import { DataTable } from '#lib/components/data/data-table/index.ts';
	import { ACTION, session } from '#lib/features/auth/index.ts';
	import { relativeTime } from '#lib/utils/format.ts';
	import { handoverLeadsInfiniteQuery, handoverSummaryQuery } from '../queries';
	import { handoverCounts } from '../view-models';
	import type { HandoverLead } from '../schemas';
	import HandoverDialog from './HandoverDialog.svelte';

	/**
	 * HandoverLeadsPanel: a leaver's leads (ADR 0076 L3-L6), with what is waiting (by stage, pending reminders)
	 * and the two ways out: reassign the ticked leads, or everything. The leads stay the leaver's until this is done.
	 */
	type Props = { membershipId: string; name: string };
	let { membershipId, name }: Props = $props();

	const list = handoverLeadsInfiniteQuery(() => membershipId);
	const summary = handoverSummaryQuery(() => membershipId);
	const selection = createBulkSelection<{ id: string }>(() => membershipId);
	const dialog = createDialogState();
	/** The ids the open dialog moves: the ticked leads, or none = everything of the leaver. */
	let moving = $state<string[]>([]);

	const mayAssign = $derived(session.canAny(...ACTION.leadAssign));
	const counts = $derived(summary.data ? handoverCounts(summary.data) : null);

	function reassign(ids: string[]) {
		moving = ids;
		dialog.show();
	}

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

{#snippet empty()}
	<EmptyState
		icon={Inbox}
		title="No leads to hand over"
		description={`${name} holds no leads in your scope.`}
	/>
{/snippet}

<div class="stack stack-relaxed">
	{#if counts && counts.total > 0}
		<Card.Root>
			<Card.Header>
				<Card.Title>Waiting on a new owner</Card.Title>
				<Card.Description>
					{counts.total}
					{counts.total === 1 ? 'lead' : 'leads'}
					{#if counts.pendingReminders > 0}
						and {counts.pendingReminders} pending
						{counts.pendingReminders === 1 ? 'reminder' : 'reminders'}
					{/if}
				</Card.Description>
			</Card.Header>
			<Card.Content>
				<div class="cluster">
					{#each counts.stages as s (s.stage)}
						<Badge variant="outline">{s.label} {s.count}</Badge>
					{/each}
				</div>
			</Card.Content>
		</Card.Root>
	{/if}

	{#if mayAssign}
		<div class="cluster">
			<Button disabled={selection.count === 0} onclick={() => reassign([...selection.selected])}>
				<Icon icon={Users} size="sm" /> Reassign selected ({selection.count})
			</Button>
			<Button variant="secondary" onclick={() => reassign([])}>Reassign all</Button>
		</div>
	{/if}

	<DataTable
		{columns}
		data={list.items}
		getRowId={(l) => l.id}
		noun="leads"
		caption={`Leads of ${name}`}
		{empty}
		selection={mayAssign
			? { mode: 'multi', state: selection, rowLabel: (l) => `Select ${l.contact_name}` }
			: undefined}
		pagination={{ mode: 'cursor', list }}
	/>
</div>

<HandoverDialog
	bind:open={dialog.open}
	onOpenChange={dialog.onOpenChange}
	fromMembershipId={membershipId}
	fromName={name}
	leadIds={moving}
	rows={list.items}
/>
