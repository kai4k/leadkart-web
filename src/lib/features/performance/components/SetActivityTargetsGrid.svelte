<script lang="ts">
	/**
	 * One month's activity targets of the members the caller may set (`can_set`), a cell per metric. Only changed
	 * cells are sent, each member with the version read; a 409 re-reads the month and keeps what was typed.
	 */
	import { _ } from 'svelte-i18n';
	import ActionFooter from '#lib/components/form/ActionFooter.svelte';
	import NumberInput from '#lib/components/form/NumberInput.svelte';
	import { Select } from '#lib/components/form/index.ts';
	import { DataTable, type DataTableColumn } from '#lib/components/data/data-table/index.ts';
	import MoneyCell from '#lib/components/data/MoneyCell.svelte';
	import PaneHeader from '#lib/components/data/PaneHeader.svelte';
	import { Alert, Button, ConfirmDialog, EmptyState } from '#lib/components/ui/index.ts';
	import { ConflictError, describeError } from '#lib/api/api-errors.ts';
	import { createDialogState } from '#lib/hooks/index.ts';
	import { TrendingUp } from '#lib/icons/index.ts';
	import { addMonths, pastMonths, type TargetCalendar } from '#lib/utils/business-calendar.ts';
	import { formatPeriodLong } from '#lib/utils/format.ts';
	import { activityGridQuery, saveActivityMutation } from '../queries';
	import type { ActivityMember } from '../schemas';
	import {
		METRICS,
		TARGET_METRICS,
		changedPlans,
		copyLastMonth,
		valueOf,
		type Edits,
		type Metric
	} from '../view-models';

	let { calendar }: { calendar: TargetCalendar } = $props();

	let picked = $state('');
	const month = $derived(picked || calendar.thisMonth);
	const grid = activityGridQuery(() => month);
	const last = activityGridQuery(() => addMonths(month, -1));
	const save = saveActivityMutation($_('activityTargets.set.saved'));

	const rows = $derived((grid.data?.members ?? []).filter((m) => m.can_set));
	let edits = $state<Edits>({});
	const plans = $derived(changedPlans(rows, edits));

	function edit(member: ActivityMember, metric: Metric, value: number | null) {
		edits[member.membership_id] = { ...edits[member.membership_id], [metric]: value };
	}

	const discard = createDialogState<string>();
	function pick(option: string) {
		if (option === month) return;
		if (plans.length > 0) discard.show(option);
		else switchTo(option);
	}
	function switchTo(option: string) {
		picked = option;
		edits = {};
		save.reset();
		discard.close();
	}
	function submit() {
		save.mutate({ month, body: { plans } }, { onSuccess: () => (edits = {}) });
	}

	const failure = $derived.by(() => {
		if (!save.error) return null;
		if (save.error instanceof ConflictError) return $_('activityTargets.set.conflict');
		return describeError(save.error, { fallback: $_('activityTargets.set.failed') });
	});

	const metricName = (metric: Metric) => $_(TARGET_METRICS[metric].label);
	const cellName = (member: ActivityMember, metric: Metric) =>
		$_('activityTargets.set.cell', {
			values: { metric: metricName(metric), name: member.name }
		});

	const cells = {
		calls: callsCell,
		connected_calls: connectedCell,
		new_customers: customersCell,
		collections_paise: collectionsCell,
		quotations: quotationsCell,
		orders: ordersCell
	};
	const columns: DataTableColumn<ActivityMember>[] = $derived([
		{
			id: 'name',
			header: $_('activityTargets.set.member'),
			accessor: (m) => m.name,
			primary: true
		},
		...METRICS.map((metric) => ({
			id: metric,
			header: metricName(metric),
			cell: cells[metric],
			align: 'end' as const
		}))
	]);
</script>

{#snippet count(member: ActivityMember, metric: Metric)}
	<div class="min-w-44">
		<NumberInput
			bind:value={() => valueOf(member, metric, edits), (v) => edit(member, metric, v)}
			label={cellName(member, metric)}
			srLabel
			min={0}
			placeholder={$_('activityTargets.set.none')}
		/>
	</div>
{/snippet}

{#snippet callsCell(m: ActivityMember)}{@render count(m, 'calls')}{/snippet}
{#snippet connectedCell(m: ActivityMember)}{@render count(m, 'connected_calls')}{/snippet}
{#snippet customersCell(m: ActivityMember)}{@render count(m, 'new_customers')}{/snippet}
{#snippet quotationsCell(m: ActivityMember)}{@render count(m, 'quotations')}{/snippet}
{#snippet ordersCell(m: ActivityMember)}{@render count(m, 'orders')}{/snippet}
{#snippet collectionsCell(member: ActivityMember)}
	<div class="min-w-52">
		<MoneyCell
			label={cellName(member, 'collections_paise')}
			value={valueOf(member, 'collections_paise', edits)}
			placeholder={$_('activityTargets.set.none')}
			onChange={(paise) => edit(member, 'collections_paise', paise)}
		/>
	</div>
{/snippet}

<section
	aria-label={$_('activityTargets.views.view', { values: { view: 'set' } })}
	class="flex h-full min-h-0 flex-col"
	data-testid="set-activity-targets"
>
	<PaneHeader
		app="reports"
		title={$_('activityTargets.set.heading', { values: { month: formatPeriodLong(month) } })}
		wrap
	>
		{#snippet action()}
			{#each [calendar.thisMonth, addMonths(calendar.thisMonth, 1)] as option (option)}
				<Button
					size="sm"
					variant={option === month ? 'primary' : 'secondary'}
					aria-pressed={option === month}
					onclick={() => pick(option)}
				>
					{formatPeriodLong(option)}
				</Button>
			{/each}
			<div class="w-44">
				<Select
					label={$_('activityTargets.set.earlier')}
					srLabel
					placeholder={$_('activityTargets.set.earlier')}
					options={pastMonths(calendar).map((m) => ({ value: m, label: formatPeriodLong(m) }))}
					value={month < calendar.thisMonth ? month : ''}
					onchange={(e) => pick(e.currentTarget.value)}
				/>
			</div>
			<Button
				size="sm"
				variant="secondary"
				disabled={!last.data}
				onclick={() => (edits = copyLastMonth(rows, last.data?.members ?? [], edits))}
			>
				{$_('activityTargets.set.copy')}
			</Button>
		{/snippet}
	</PaneHeader>

	<div data-part="rows" class="min-h-0 flex-1 overflow-y-auto p-3">
		<DataTable
			{columns}
			data={rows}
			getRowId={(m) => m.membership_id}
			noun="targets"
			query={grid}
			caption={$_('activityTargets.set.caption')}
		>
			{#snippet empty()}
				<EmptyState
					icon={TrendingUp}
					title={$_('activityTargets.set.emptyTitle')}
					description={$_('activityTargets.set.emptyDescription')}
				/>
			{/snippet}
		</DataTable>
	</div>

	{#if failure}
		<div class="px-3"><Alert variant="destructive">{failure}</Alert></div>
	{/if}
	<ActionFooter>
		<Button disabled={plans.length === 0 || save.isPending} onclick={submit}>
			{$_('activityTargets.set.save')}
		</Button>
	</ActionFooter>
</section>

<ConfirmDialog
	bind:open={discard.open}
	onOpenChange={discard.onOpenChange}
	title={$_('activityTargets.set.discard.title')}
	description={$_('activityTargets.set.discard.description')}
	confirmLabel={$_('activityTargets.set.discard.confirm')}
	cancelLabel={$_('activityTargets.set.discard.cancel')}
	variant="warning"
	onConfirm={() => {
		if (discard.target) switchTo(discard.target);
	}}
/>
