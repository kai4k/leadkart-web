<script lang="ts">
	/**
	 * The "Set targets" grid: a `DataTable` with one row per member of the caller's team for one month, a money cell
	 * for the target (`MoneyCell`), the product targets of the row in a sheet, and the toolbar's "Copy last month" and
	 * "Spread quarter". The pane's one action is "Save targets". Go decides who is eligible (members strictly inside
	 * the caller's scope, never the caller) and answers the saved board; a plan changed meanwhile is a 409 that
	 * reloads the numbers. Only the plans that changed are sent, each with the version it was read at.
	 */
	import ActionFooter from '#lib/components/form/ActionFooter.svelte';
	import { DataTable, type DataTableColumn } from '#lib/components/data/data-table/index.ts';
	import { MoneyCell } from '#lib/components/data/index.ts';
	import { Alert, AppPebble, Button, EmptyState } from '#lib/components/ui/index.ts';
	import { APP_ICONS } from '#lib/config/nav-icons.ts';
	import { describeError } from '#lib/api/errors.ts';
	import { createDialogState } from '#lib/hooks/index.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { TrendingUp } from '#lib/icons/index.ts';
	import { formatMoneyShort, formatMonthLong } from '#lib/utils/format.ts';
	import { saveTargetsMutation, targetsBoardQuery } from '../queries';
	import type { Period, TargetNode } from '../schemas';
	import {
		addMonths,
		changedPlans,
		monthOf,
		nodeLines,
		quarterOf,
		type LineEdit
	} from '../view-models';
	import ProductLinesSheet from './ProductLinesSheet.svelte';
	import SpreadQuarterSheet from './SpreadQuarterSheet.svelte';

	let { now }: { now: Date } = $props();

	const thisMonth = $derived(monthOf(now));
	// a manager sets this month and the next; a past month is locked in Go (the Owner and Admin reach it elsewhere)
	let month = $state<Period>('');
	const chosen = $derived(month || thisMonth);
	const board = targetsBoardQuery(() => ({ from: chosen, to: chosen }));
	const last = targetsBoardQuery(() => ({
		from: addMonths(chosen, -1),
		to: addMonths(chosen, -1)
	}));
	const save = saveTargetsMutation();

	const me = $derived(session.principal?.membershipId);
	// who can be given a target: not the caller, and a leaver only while they keep one
	const rows = $derived(
		(board.data?.nodes ?? []).filter(
			(n: TargetNode) => n.membership_id !== me && (n.active || n.target_paise !== null)
		)
	);
	const lastTarget = $derived(
		new Map((last.data?.nodes ?? []).map((n) => [n.membership_id, n.target_paise]))
	);

	// what the person typed (integer paise) and the product lines they edited, by member; a field they did not touch
	// shows what is stored
	let edits = $state<Record<string, number | null>>({});
	let lineEdits = $state<Record<string, LineEdit[]>>({});
	const valueOf = (node: TargetNode) =>
		node.membership_id in edits ? (edits[node.membership_id] ?? null) : node.target_paise;
	const linesOf = (node: TargetNode) => lineEdits[node.membership_id] ?? nodeLines(node);
	const plans = $derived(
		changedPlans(
			rows,
			new Map(Object.entries(edits).map(([id, paise]) => [id, paise ?? null])),
			new Map(Object.entries(lineEdits))
		)
	);

	function copyLastMonth() {
		edits = Object.fromEntries(
			rows.map((n) => [n.membership_id, lastTarget.get(n.membership_id) ?? null])
		);
	}
	function pick(option: Period) {
		month = option;
		edits = {};
		lineEdits = {};
	}
	function submit() {
		// the answer is the month's board, so the fields show what is stored again
		save.mutate(
			{ period: chosen, body: { plans } },
			{
				onSuccess: () => {
					edits = {};
					lineEdits = {};
				}
			}
		);
	}

	const failure = $derived(
		save.error
			? describeError(save.error, {
					fallback: 'The targets could not be saved. Try again.',
					status: {
						409: 'A target changed since you opened this page. The numbers are reloaded: apply your change again.'
					}
				})
			: null
	);
	// a stale plan: show the numbers as they are now
	$effect(() => {
		if (save.error && (save.error as { status?: number }).status === 409) void board.refetch();
	});

	const linesSheet = createDialogState();
	let editing = $state<TargetNode | null>(null);
	const spreadSheet = createDialogState();
	const quarter = $derived(quarterOf(now));
	const openMonths = $derived(
		[quarter.from, addMonths(quarter.from, 1), quarter.to].filter((m) => m >= thisMonth)
	);

	const columns: DataTableColumn<TargetNode>[] = [
		{ id: 'name', header: 'Member', accessor: (n) => n.name, primary: true, sortable: true },
		{
			id: 'last',
			header: 'Last month',
			accessor: (n) =>
				lastTarget.get(n.membership_id) == null
					? '—'
					: formatMoneyShort(lastTarget.get(n.membership_id)),
			align: 'end',
			hideBelow: 'md'
		},
		{ id: 'target', header: 'Target', cell: targetCell, align: 'end' },
		{ id: 'products', header: 'Products', cell: productsCell, align: 'end' }
	];
	const monthLabel = (period: Period) =>
		formatMonthLong(new Date(Number(period.slice(0, 4)), Number(period.slice(5)) - 1, 1));
</script>

{#snippet targetCell(node: TargetNode)}
	<MoneyCell
		label={node.name}
		value={valueOf(node)}
		onChange={(paise) => (edits[node.membership_id] = paise)}
	/>
{/snippet}

{#snippet productsCell(node: TargetNode)}
	<Button
		size="sm"
		variant="secondary"
		aria-label="Product targets of {node.name}"
		onclick={() => {
			editing = node;
			linesSheet.show();
		}}
	>
		{linesOf(node).length}
		{linesOf(node).length === 1 ? 'product' : 'products'}
	</Button>
{/snippet}

<section aria-label="Set targets" class="flex h-full min-h-0 flex-col" data-testid="set-targets">
	<header class="bg-card border-border flex shrink-0 flex-wrap items-center gap-2 border-b p-3">
		<AppPebble app="reports" icon={APP_ICONS.reports} size="xs" />
		<h2 class="h6 min-w-0 flex-1 truncate">Targets for {monthLabel(chosen)}</h2>
		{#each [thisMonth, addMonths(thisMonth, 1)] as option (option)}
			<Button
				size="sm"
				variant={option === chosen ? 'primary' : 'secondary'}
				aria-pressed={option === chosen}
				onclick={() => pick(option)}
			>
				{monthLabel(option)}
			</Button>
		{/each}
		<Button size="sm" variant="secondary" disabled={!last.data} onclick={copyLastMonth}>
			Copy last month
		</Button>
		<Button
			size="sm"
			variant="secondary"
			disabled={rows.length === 0}
			onclick={() => spreadSheet.show()}
		>
			Spread quarter
		</Button>
	</header>

	<div data-part="rows" class="min-h-0 flex-1 overflow-y-auto p-3">
		<DataTable
			{columns}
			data={rows}
			getRowId={(n) => n.membership_id}
			noun="targets"
			query={board}
			caption="Targets of the members of your team"
		>
			{#snippet empty()}
				<EmptyState
					icon={TrendingUp}
					title="Nobody to set targets for"
					description="The members who report to you appear here."
				/>
			{/snippet}
		</DataTable>
	</div>

	{#if failure}
		<div class="px-3"><Alert variant="destructive">{failure}</Alert></div>
	{/if}
	<ActionFooter>
		<Button disabled={plans.length === 0 || save.isPending} onclick={submit}>Save targets</Button>
	</ActionFooter>
</section>

{#if editing}
	{@const member = editing}
	<ProductLinesSheet
		bind:open={linesSheet.open}
		onOpenChange={linesSheet.onOpenChange}
		member={member.name}
		lines={linesOf(member)}
		onApply={(lines) => (lineEdits[member.membership_id] = lines)}
	/>
{/if}

<SpreadQuarterSheet
	bind:open={spreadSheet.open}
	onOpenChange={spreadSheet.onOpenChange}
	members={rows.filter((n) => n.active).map((n) => ({ id: n.membership_id, name: n.name }))}
	months={openMonths}
	quarterLabel={quarter.label}
/>
