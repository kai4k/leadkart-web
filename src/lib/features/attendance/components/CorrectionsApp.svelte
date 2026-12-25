<script lang="ts">
	import { page } from '$app/state';
	import { CORRECTION_PANE } from '../panes';
	/**
	 * Attendance corrections: one's own, the ones waiting on a manager and every one in reach, each beside its
	 * list. A correction is never opened by id in the address: the pane is state.
	 */
	import ListPane from '#lib/components/data/ListPane.svelte';
	import StatusListRow from '#lib/components/data/StatusListRow.svelte';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import { Select } from '#lib/components/form/index.ts';
	import { Button, EmptyState } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { createPaneSelection } from '#lib/hooks/index.ts';
	import { Icon, Inbox, Plus } from '#lib/icons/index.ts';
	import { correctionList } from '../queries';
	import type { CorrectionBox } from '../schemas';
	import { correctionRow } from '../view-models';
	import CorrectionDetail from './CorrectionDetail.svelte';
	import CorrectionDialog from './CorrectionDialog.svelte';

	const decides = $derived(session.canAny(P.peopleAttendanceManage, P.peopleAttendanceManageAll));
	const reads = $derived(session.canAny(P.peopleAttendanceReadTeam, P.peopleAttendanceReadAll));
	const boxes = $derived([
		{ value: 'mine', label: 'My requests' },
		...(decides ? [{ value: 'to_decide', label: 'To decide' }] : []),
		...(reads ? [{ value: 'all', label: 'All requests' }] : [])
	]);
	// Home's queue line opens this box
	let box = $state<CorrectionBox>(
		page.url.searchParams.get('box') === 'to_decide' ? 'to_decide' : 'mine'
	);
	let asking = $state(false);

	const corrections = correctionList(() => box);
	const selection = createPaneSelection(CORRECTION_PANE);
</script>

<PageHeader title="Corrections" />

<div data-app-fit>
	<AppFrame bind:detailOpen={selection.detailOpen} detailTitle="Correction">
		{#snippet list()}
			<ListPane
				list={corrections}
				app="team"
				title="Corrections"
				noun="corrections"
				testId="corrections"
				rowKey={(c) => c.id}
				empty={{ title: 'No corrections', description: 'Requests to put a day right show here.' }}
				action={session.can(P.peopleAttendanceRecord) ? ask : undefined}
				toolbar={boxes.length > 1 ? filter : undefined}
			>
				{#snippet row(c)}
					<StatusListRow
						row={correctionRow(c, box)}
						onclick={() => selection.open(c.id)}
						current={c.id === selection.id}
					/>
				{/snippet}
			</ListPane>
		{/snippet}

		{#snippet detail()}
			{#if selection.id}
				{#key selection.id}<CorrectionDetail id={selection.id} />{/key}
			{:else}
				<EmptyState
					icon={Inbox}
					title="Pick a correction"
					description="Its times, reason and decision open here."
				/>
			{/if}
		{/snippet}
	</AppFrame>
</div>

{#snippet filter()}
	<Select
		label="Show"
		srLabel
		bind:value={() => box, (v) => (box = v as CorrectionBox)}
		options={boxes}
	/>
{/snippet}

{#snippet ask()}
	<Button size="sm" onclick={() => (asking = true)}>
		<Icon icon={Plus} size="xs" /> Request
	</Button>
{/snippet}

<CorrectionDialog open={asking} onOpenChange={(o) => (asking = o)} />
