<script lang="ts">
	/**
	 * ReportingHistory: who a member has reported to, newest change first (`GET /users/{id}/reporting-history`),
	 * paged like the other histories (`PagedTimeline`). Ids become names through ONE `GET /users/names` call for the
	 * pages loaded (a member who left reads "(left)"). A change made by LeadKart support says "LeadKart support",
	 * never an operator's name.
	 */
	import { Card } from '#lib/components/ui/index.ts';
	import PagedTimeline from '#lib/components/data/PagedTimeline.svelte';
	import { Users } from '#lib/icons/index.ts';
	import { relativeTime } from '#lib/utils/format.ts';
	import type { TimelineEntry } from '#lib/utils/timeline-entry.ts';
	import { memberNamesQuery, reportingHistoryList } from '../queries';
	import type { ReportingChange } from '../schemas';
	import { historyEntry, historyNameIds } from '../view-models-lifecycle';

	type Props = { membershipId: string };
	let { membershipId }: Props = $props();

	const list = reportingHistoryList(() => membershipId);
	const namesQuery = memberNamesQuery(() => historyNameIds(list.items));

	// Names are an enhancement: until they land (or when Go refuses the lookup) a row says "Unknown member", never an id.
	function toEntry(change: ReportingChange): TimelineEntry {
		const e = historyEntry(change, namesQuery.data ?? new Map());
		return {
			id: e.id,
			title: e.summary,
			time: relativeTime(e.changedAt),
			datetime: e.changedAt,
			lines: [
				...(e.reason ? [e.reason] : []),
				`By ${e.by}${e.batch ? ' · part of a bulk move' : ''}`
			]
		};
	}
</script>

<Card.Root padding="md" class="mt-4">
	<Card.Header>
		<Card.Title>Reporting history</Card.Title>
		<Card.Description>Every change of who this member reports to.</Card.Description>
	</Card.Header>
	<Card.Content>
		<PagedTimeline
			{list}
			{toEntry}
			icon={Users}
			noun="reporting history"
			emptyTitle="No changes yet"
			emptyDescription="This member's reporting line has not changed."
			testId="reporting-history-timeline"
		/>
	</Card.Content>
</Card.Root>
