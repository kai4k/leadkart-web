<script lang="ts">
	/** One recurring task. It is not edited: pause it and add another. */
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import { Badge, Button, DescriptionList } from '#lib/components/ui/index.ts';
	import { createRowSubmit } from '#lib/api/command-submit.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { attributionName, memberNamesQuery } from '#lib/features/users/index.ts';
	import { formatDate } from '#lib/utils/format.ts';
	import { taskSeriesActiveMutation, taskSeriesQuery } from '../queries';
	import { PRIORITY_LABEL, seriesRule, TYPE_LABEL } from '../view-models';

	let { id }: { id: string } = $props();

	const detail = taskSeriesQuery(() => id);
	const toggle = createRowSubmit(taskSeriesActiveMutation(), () => detail.data);
	const names = memberNamesQuery(() =>
		[detail.data?.assigned_to_membership_id, detail.data?.reviewer_membership_id].filter(
			(m) => m !== undefined
		)
	);
	const name = (memberId: string) => attributionName(names.data ?? new Map(), memberId);
</script>

<QueryState
	query={detail}
	noun="recurring task"
	notFound="This recurring task is not available to you."
>
	{#snippet children(s)}
		<DetailPane
			testId="task-series-detail"
			footer={session.canAny(P.tasksManage) ? actions : undefined}
		>
			{#snippet title()}{s.title}{/snippet}
			{#snippet meta()}<p>{seriesRule(s)}</p>{/snippet}
			{#snippet badge()}<Badge variant={s.active ? 'success' : 'secondary'}>
					{s.active ? 'Active' : 'Paused'}
				</Badge>{/snippet}
			<DescriptionList
				items={[
					{ label: 'Assignee', value: name(s.assigned_to_membership_id) },
					{ label: 'Type', value: TYPE_LABEL[s.type] },
					{ label: 'Priority', value: PRIORITY_LABEL[s.priority] },
					{ label: 'Next on', value: s.active ? formatDate(s.next_on) : '—' },
					{ label: 'Starts', value: formatDate(s.starts_on) },
					{ label: 'Ends', value: s.ends_on ? formatDate(s.ends_on) : 'No end date' },
					{
						label: 'Review',
						value: !s.review_required
							? 'Not needed'
							: s.reviewer_membership_id
								? name(s.reviewer_membership_id)
								: 'Assigner or manager'
					},
					{ label: 'Details', value: s.description || '—', span: 2 as const, multiline: true }
				]}
			/>
		</DetailPane>

		{#snippet actions()}
			<Button
				variant="secondary"
				onclick={() =>
					toggle({ id: s.series_id, active: !s.active }, `${s.series_id}:${!s.active}`)}
			>
				{s.active ? 'Pause' : 'Resume'}
			</Button>
		{/snippet}
	{/snippet}
</QueryState>
