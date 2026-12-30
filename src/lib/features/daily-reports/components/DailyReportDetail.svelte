<script lang="ts">
	/** One daily report with the day's figures: its writer edits and submits it, a reviewer approves or returns it. */
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import { ReasonConfirmDialog } from '#lib/components/feedback/index.ts';
	import { Alert, Badge, Button, DescriptionList } from '#lib/components/ui/index.ts';
	import { describeError } from '#lib/api/api-errors.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { formatDate, formatDateTime } from '#lib/utils/format.ts';
	import {
		approveReportMutation,
		reportQuery,
		returnReportMutation,
		submitReportMutation
	} from '../queries';
	import { countItems, editable, reportState } from '../view-models';
	import ReportDialog from './ReportDialog.svelte';

	let { id }: { id: string } = $props();

	const detail = reportQuery(() => id);
	const submit = submitReportMutation();
	const approve = approveReportMutation();
	const giveBack = returnReportMutation();
	let asking = $state<'approve' | 'return' | null>(null);
	let editing = $state(false);

	const refused = {
		failed: 'That could not be saved. Try again.',
		forbidden: 'You cannot do this with this report.',
		notFound: 'This report is no longer available to you.',
		conflict: 'This report has changed. Check it again.'
	};

	const failure = $derived(
		submit.error
			? describeError(submit.error, {
					fallback: refused.failed,
					status: { 403: refused.forbidden, 404: refused.notFound, 409: refused.conflict }
				})
			: null
	);
</script>

<QueryState query={detail} noun="report" notFound={refused.notFound}>
	{#snippet children(r)}
		{@const state = reportState(r.state)}
		{@const mine = r.membership_id === session.principal?.membershipId}
		{@const writes = mine && editable(r) && session.can(P.peopleReportsSubmit)}
		{@const reviews = !mine && r.state === 'submitted' && session.can(P.peopleReportsReview)}
		<DetailPane testId="daily-report-detail" footer={writes || reviews ? actions : undefined}>
			{#snippet title()}{r.member_name}{/snippet}
			{#snippet meta()}<p>{formatDate(r.business_date)}</p>{/snippet}
			{#snippet badge()}<Badge variant={state.variant}>{state.label}</Badge>{/snippet}

			{#if failure}
				<Alert variant="tray" tone="danger">{failure}</Alert>
			{/if}
			<DescriptionList
				items={[
					{ label: 'Done', value: r.notes, span: 2 as const, multiline: true },
					{ label: 'Plan', value: r.plan, span: 2 as const, multiline: true },
					...countItems(r.counts),
					{
						label: 'Figures',
						value: r.counts_unavailable ? 'Counts are catching up' : '',
						span: 2 as const
					},
					...r.reviews.map((v) => ({
						label: `${reportState(v.outcome).label} by ${v.by_name}`,
						value: [formatDateTime(v.at), v.comment].filter(Boolean).join('\n'),
						span: 2 as const,
						multiline: true
					}))
				].filter((f) => f.value)}
			/>
		</DetailPane>

		{#snippet actions()}
			{#if writes}
				<Button variant="secondary" onclick={() => (editing = true)}>Edit</Button>
				<Button loading={submit.isPending} onclick={() => submit.mutate({ id: r.id })}>
					Submit
				</Button>
			{:else}
				<span class="flex gap-2">
					<Button variant="secondary" onclick={() => (asking = 'return')}>Send back</Button>
					<Button onclick={() => (asking = 'approve')}>Approve</Button>
				</span>
			{/if}
		{/snippet}

		<ReportDialog open={editing} onOpenChange={(o) => (editing = o)} report={r} />
		<ReasonConfirmDialog
			bind:open={() => asking === 'approve', (o) => (asking = o ? 'approve' : null)}
			onOpenChange={(o) => (asking = o ? 'approve' : null)}
			title="Approve this report?"
			description="The writer sees your comment."
			confirmLabel="Approve"
			variant="default"
			reasonLabel="Comment (optional)"
			reasonRequired={false}
			reasonMaxLength={1000}
			messages={refused}
			onConfirm={async (comment) => {
				await approve.mutateAsync({ id: r.id, comment: comment ?? '' });
			}}
		/>
		<ReasonConfirmDialog
			bind:open={() => asking === 'return', (o) => (asking = o ? 'return' : null)}
			onOpenChange={(o) => (asking = o ? 'return' : null)}
			title="Send this report back?"
			description="The writer changes it and submits it again."
			confirmLabel="Send back"
			variant="warning"
			reasonLabel="What should change?"
			reasonMaxLength={1000}
			messages={refused}
			onConfirm={async (comment) => {
				await giveBack.mutateAsync({ id: r.id, comment: comment ?? '' });
			}}
		/>
	{/snippet}
</QueryState>
