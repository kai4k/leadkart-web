<script lang="ts">
	/**
	 * ReportingHistory: who a member has reported to, newest change first (`GET /users/{id}/reporting-history`).
	 * Ids become names through ONE `GET /users/names` call for the page (a member who left reads "(left)").
	 * A change made by LeadKart support says "LeadKart support", never an operator's name.
	 */
	import { Card, EmptyState, Skeleton, Timeline } from '#lib/components/ui/index.ts';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { Users } from '#lib/icons/index.ts';
	import { relativeTime } from '#lib/utils/format.ts';
	import { memberNamesQuery, reportingHistoryQuery } from '../queries';
	import { historyEntries, historyNameIds } from '../view-models-lifecycle';

	type Props = { membershipId: string };
	let { membershipId }: Props = $props();

	const historyQuery = reportingHistoryQuery(() => membershipId);
	const changes = $derived(historyQuery.data?.items ?? []);
	const namesQuery = memberNamesQuery(() => historyNameIds(changes));
	// Names are an enhancement: until they land (or when Go refuses the lookup) a row says "Unknown member", never an id.
	const entries = $derived(historyEntries(changes, namesQuery.data ?? new Map()));
</script>

<Card.Root padding="md" class="mt-4">
	<Card.Header>
		<Card.Title>Reporting history</Card.Title>
		<Card.Description>Every change of who this member reports to.</Card.Description>
	</Card.Header>
	<Card.Content>
		<QueryState query={historyQuery} noun="reporting history" isEmpty={(p) => p.items.length === 0}>
			{#snippet skeleton()}
				<Skeleton class="h-12 w-full rounded-md" />
			{/snippet}
			{#snippet empty()}
				<EmptyState
					icon={Users}
					title="No changes yet"
					description="This member's reporting line has not changed."
				/>
			{/snippet}
			<Timeline.Root data-testid="reporting-history-timeline">
				{#each entries as e (e.id)}
					<Timeline.Item
						icon={Users}
						iconAccent="primary"
						title={e.summary}
						time={relativeTime(e.changedAt)}
						datetime={e.changedAt}
					>
						{#if e.reason}
							<p class="body-sm text-muted-foreground">{e.reason}</p>
						{/if}
						<p class="caption text-subtle-foreground">
							By {e.by}{e.batch ? ' · part of a bulk move' : ''}
						</p>
					</Timeline.Item>
				{/each}
			</Timeline.Root>
		</QueryState>
	</Card.Content>
</Card.Root>
