<script lang="ts">
	/** One monthly review with the month's figures: the reviewer edits and shares it, the member acknowledges it. */
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import { ReasonConfirmDialog } from '#lib/components/feedback/index.ts';
	import { Alert, Badge, Button, DescriptionList } from '#lib/components/ui/index.ts';
	import { describeError } from '#lib/api/api-errors.ts';
	import { countItems } from '#lib/features/daily-reports/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { formatDateTime, formatPeriodLong } from '#lib/utils/format.ts';
	import {
		acknowledgeReviewMutation,
		monthSummaryQuery,
		reviewQuery,
		shareReviewMutation
	} from '../queries';
	import { ratingLabel, reviewState, summaryItems } from '../view-models';
	import ReviewDialog from './ReviewDialog.svelte';

	let { id }: { id: string } = $props();

	const detail = reviewQuery(() => id);
	const share = shareReviewMutation();
	const acknowledge = acknowledgeReviewMutation();
	let acknowledging = $state(false);
	let editing = $state(false);

	const refused = {
		failed: 'That could not be saved. Try again.',
		forbidden: 'You cannot do this with this review.',
		notFound: 'This review is no longer available to you.',
		conflict: 'This review has changed. Check it again.'
	};

	const failure = $derived(
		share.error
			? describeError(share.error, {
					fallback: refused.failed,
					status: { 403: refused.forbidden, 404: refused.notFound, 409: refused.conflict }
				})
			: null
	);

	const summary = monthSummaryQuery(
		() => detail.data?.membership_id ?? '',
		() => detail.data?.month ?? ''
	);
</script>

<QueryState query={detail} noun="review" notFound={refused.notFound}>
	{#snippet children(r)}
		{@const state = reviewState(r.state)}
		{@const mine = r.membership_id === session.principal?.membershipId}
		{@const writes = !mine && r.state !== 'acknowledged' && session.can(P.peopleReviewsWrite)}
		{@const acknowledges = mine && r.state === 'shared'}
		<DetailPane testId="review-detail" footer={writes || acknowledges ? actions : undefined}>
			{#snippet title()}{r.member_name}{/snippet}
			{#snippet meta()}<p>{formatPeriodLong(r.month)} · by {r.reviewer_name}</p>{/snippet}
			{#snippet badge()}<Badge variant={state.variant}>{state.label}</Badge>{/snippet}

			{#if failure}
				<Alert variant="tray" tone="danger">{failure}</Alert>
			{/if}
			<DescriptionList
				items={[
					{ label: 'Rating', value: ratingLabel(r.rating), span: 2 as const },
					{ label: 'Strengths', value: r.strengths, span: 2 as const, multiline: true },
					{ label: 'To improve', value: r.improvements, span: 2 as const, multiline: true },
					{ label: 'Goals', value: r.goals, span: 2 as const, multiline: true },
					{
						label: 'Private note',
						value: mine ? '' : (r.manager_note ?? ''),
						span: 2 as const,
						multiline: true
					},
					{
						label: 'Acknowledged',
						value: r.acknowledged_at
							? [formatDateTime(r.acknowledged_at), r.acknowledgement_comment]
									.filter(Boolean)
									.join('\n')
							: '',
						span: 2 as const,
						multiline: true
					},
					...(summary.data
						? [...summaryItems(summary.data), ...countItems(summary.data.counts)]
						: [])
				].filter((f) => f.value)}
			/>
		</DetailPane>

		{#snippet actions()}
			{#if writes}
				<Button variant="secondary" onclick={() => (editing = true)}>Edit</Button>
				{#if r.state === 'draft'}
					<Button loading={share.isPending} onclick={() => share.mutate({ id: r.id })}>
						Share
					</Button>
				{/if}
			{:else}
				<Button onclick={() => (acknowledging = true)}>Acknowledge</Button>
			{/if}
		{/snippet}

		<ReviewDialog open={editing} onOpenChange={(o) => (editing = o)} review={r} />
		<ReasonConfirmDialog
			bind:open={() => acknowledging, (o) => (acknowledging = o)}
			onOpenChange={(o) => (acknowledging = o)}
			title="Acknowledge this review?"
			description="Your reviewer sees your comment."
			confirmLabel="Acknowledge"
			variant="default"
			reasonLabel="Comment (optional)"
			reasonRequired={false}
			reasonMaxLength={1000}
			messages={refused}
			onConfirm={async (comment) => {
				await acknowledge.mutateAsync({ id: r.id, comment: comment ?? '' });
			}}
		/>
	{/snippet}
</QueryState>
