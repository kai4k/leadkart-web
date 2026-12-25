<script lang="ts">
	/**
	 * Monthly reviews: the team's month as a board and one's own reviews, each beside its list.
	 * The pane is state, so no id reaches the address.
	 */
	import ListPane from '#lib/components/data/ListPane.svelte';
	import StatusListRow from '#lib/components/data/StatusListRow.svelte';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import { Select } from '#lib/components/form/index.ts';
	import { EmptyState } from '#lib/components/ui/index.ts';
	import { recentMonths } from '#lib/features/attendance/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { createPaneSelection } from '#lib/hooks/index.ts';
	import { Inbox } from '#lib/icons/index.ts';
	import { REVIEW_PANE } from '../panes';
	import { boardList, myReviewList } from '../queries';
	import type { BoardRow, ReviewView } from '../schemas';
	import { boardRow, myReviewRow } from '../view-models';
	import ReviewDetail from './ReviewDetail.svelte';
	import ReviewDialog from './ReviewDialog.svelte';

	const hasTeam = $derived(session.canAny(P.peopleReviewsReadTeam, P.peopleReviewsReadAll));
	const months = recentMonths(new Date());
	let chosen = $state<ReviewView | null>(null);
	const view = $derived<ReviewView>(chosen ?? (hasTeam ? 'team' : 'mine'));
	// Last month is the one usually being reviewed.
	let month = $state(months[1].value);
	/** The member whose review is being started. */
	let starting = $state<string | null>(null);

	const board = boardList(
		() => month,
		() => view === 'team'
	);
	const mine = myReviewList(() => view === 'mine');
	const selection = createPaneSelection(REVIEW_PANE);

	function openRow(r: BoardRow) {
		if (r.review_id) selection.open(r.review_id);
		else if (session.can(P.peopleReviewsWrite)) starting = r.member.id;
	}
</script>

<PageHeader title="Reviews" />

<div data-app-fit>
	<AppFrame bind:detailOpen={selection.detailOpen} detailTitle="Review">
		{#snippet list()}
			{#if view === 'team'}
				<ListPane
					list={board}
					app="team"
					title="Team reviews"
					noun="members"
					testId="review-board"
					rowKey={(r) => r.member.id}
					empty={{ title: 'No members', description: 'Your team shows here.' }}
					toolbar={filters}
				>
					{#snippet row(r)}
						<StatusListRow
							row={boardRow(r)}
							onclick={() => openRow(r)}
							current={Boolean(r.review_id) && r.review_id === selection.id}
						/>
					{/snippet}
				</ListPane>
			{:else}
				<ListPane
					list={mine}
					app="team"
					title="My reviews"
					noun="reviews"
					testId="my-reviews"
					rowKey={(r) => r.id}
					empty={{ title: 'No reviews', description: 'Reviews shared with you show here.' }}
					toolbar={hasTeam ? filters : undefined}
				>
					{#snippet row(r)}
						<StatusListRow
							row={myReviewRow(r)}
							onclick={() => selection.open(r.id)}
							current={r.id === selection.id}
						/>
					{/snippet}
				</ListPane>
			{/if}
		{/snippet}

		{#snippet detail()}
			{#if selection.id}
				{#key selection.id}<ReviewDetail id={selection.id} />{/key}
			{:else}
				<EmptyState
					icon={Inbox}
					title="Pick a review"
					description="Its notes and the month's figures open here."
				/>
			{/if}
		{/snippet}
	</AppFrame>
</div>

{#snippet filters()}
	{#if hasTeam}
		<Select
			label="Show"
			srLabel
			bind:value={() => view, (v) => (chosen = v as ReviewView)}
			options={[
				{ value: 'team', label: 'My team' },
				{ value: 'mine', label: 'My reviews' }
			]}
		/>
	{/if}
	{#if view === 'team'}
		<Select label="Month" srLabel bind:value={month} options={months} />
	{/if}
{/snippet}

<ReviewDialog
	open={starting !== null}
	onOpenChange={(o) => {
		if (!o) starting = null;
	}}
	member={starting ?? ''}
	{month}
	onCreated={(id) => selection.open(id)}
/>
