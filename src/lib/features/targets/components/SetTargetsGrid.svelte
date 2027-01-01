<script lang="ts">
	/**
	 * The "Set targets" grid: a `DataTable` with one row per member the caller may set (Go's `can_set`: the members
	 * under them, or, for the Owner and Administrator tier, everyone they outrank) for one month, a money cell for the
	 * target (`MoneyCell`), the product targets of the row in a sheet, and the toolbar's "Copy last month" and "Spread
	 * quarter". The months are this one and the next (the company's calendar); a caller Go lets reopen a past month
	 * (`may_edit_past`) also picks an earlier one and gives the reason it keeps in the history. The pane's one action is
	 * "Save targets". Only the plans that changed are sent, each with the version it was read at; a plan changed
	 * meanwhile is a 409 that re-reads the month and keeps what was typed. Switching month with unsaved edits asks
	 * first.
	 */
	import { _ } from 'svelte-i18n';
	import ActionFooter from '#lib/components/form/ActionFooter.svelte';
	import { Select, TextField } from '#lib/components/form/index.ts';
	import { DataTable, type DataTableColumn } from '#lib/components/data/data-table/index.ts';
	import MoneyCell from '#lib/components/data/MoneyCell.svelte';
	import PaneHeader from '#lib/components/data/PaneHeader.svelte';
	import { Alert, Button, ConfirmDialog, EmptyState } from '#lib/components/ui/index.ts';
	import { ApiError, ConflictError, describeError } from '#lib/api/api-errors.ts';
	import { createDialogState } from '#lib/hooks/index.ts';
	import { TrendingUp } from '#lib/icons/index.ts';
	import { formatMoneyShort, formatPeriodLong } from '#lib/utils/format.ts';
	import { saveTargetsMutation, targetsBoardQuery } from '../queries';
	import type { Period, TargetNode } from '../schemas';
	import {
		addMonths,
		changedPlans,
		copiedFromLastMonth,
		nodeLines,
		openMonthsOf,
		pastMonths,
		quarterName,
		type LineEdit,
		type TargetCalendar
	} from '../view-models';
	import ProductLinesSheet from './ProductLinesSheet.svelte';
	import SpreadQuarterSheet from './SpreadQuarterSheet.svelte';

	let { calendar }: { calendar: TargetCalendar } = $props();

	const thisMonth = $derived(calendar.thisMonth);
	let month = $state<Period>('');
	const chosen = $derived(month || thisMonth);
	const board = targetsBoardQuery(() => ({ from: chosen, to: chosen }));
	const last = targetsBoardQuery(() => ({
		from: addMonths(chosen, -1),
		to: addMonths(chosen, -1)
	}));
	const save = saveTargetsMutation($_('targets.set.saved'));

	// who can be given a target is Go's answer (`can_set`): never the caller, never above them
	const rows = $derived((board.data?.nodes ?? []).filter((n: TargetNode) => n.can_set));
	const lastTarget = $derived(
		new Map((last.data?.nodes ?? []).map((n) => [n.membership_id, n.target_paise]))
	);
	const past = $derived(chosen < thisMonth);
	const mayEditPast = $derived(board.data?.may_edit_past === true);

	// what the person typed (integer paise) and the product lines they edited, by member; a field they did not touch
	// shows what is stored
	let edits = $state<Record<string, number | null>>({});
	let lineEdits = $state<Record<string, LineEdit[]>>({});
	let reason = $state('');
	// each edited row keeps the version and target it started from: the save is checked against what was on screen then,
	// not against a later re-read
	let bases = $state.raw<Record<string, Pick<TargetNode, 'version' | 'target_paise'>>>({});
	function holdBase({ membership_id, version, target_paise }: TargetNode) {
		if (!(membership_id in bases)) bases = { ...bases, [membership_id]: { version, target_paise } };
	}
	const valueOf = (node: TargetNode) =>
		node.membership_id in edits ? (edits[node.membership_id] ?? null) : node.target_paise;
	const linesOf = (node: TargetNode) => lineEdits[node.membership_id] ?? nodeLines(node);
	const plans = $derived(
		changedPlans(
			rows.map((n) => ({ ...n, ...bases[n.membership_id] })),
			new Map(Object.entries(edits).map(([id, paise]) => [id, paise ?? null])),
			new Map(Object.entries(lineEdits))
		)
	);
	const reasonMissing = $derived(past && reason.trim() === '');

	function copyLastMonth() {
		// only the members who had a target last month; nobody else is touched (never cleared)
		const copied = copiedFromLastMonth(rows, lastTarget);
		rows.filter((n) => n.membership_id in copied).forEach(holdBase);
		edits = { ...edits, ...copied };
	}

	// switching month throws the unsaved edits away: ask first
	const discard = createDialogState<Period>();
	function pick(option: Period) {
		if (option === chosen) return;
		if (plans.length > 0) discard.show(option);
		else switchTo(option);
	}
	function switchTo(option: Period) {
		month = option;
		edits = {};
		lineEdits = {};
		reason = '';
		bases = {};
		save.reset();
		discard.close();
	}
	/** `now` without the entries that are still what was sent: what was typed since stays. */
	const unsent = <T,>(now: Record<string, T>, sent: Record<string, T>) =>
		Object.fromEntries(
			Object.entries(now).filter(([id, value]) => !(id in sent) || sent[id] !== value)
		);
	function submit() {
		const period = chosen;
		const sent = { edits: { ...edits }, lines: { ...lineEdits } };
		// the answer is the month's board, so the saved fields show what is stored again
		save.mutate(
			{ period, body: { plans, ...(past ? { reason: reason.trim() } : {}) } },
			{
				onSuccess: () => {
					if (chosen !== period) return;
					edits = unsent(edits, sent.edits);
					lineEdits = unsent(lineEdits, sent.lines);
					bases = Object.fromEntries(
						Object.entries(bases).filter(([id]) => !(id in sent.edits || id in sent.lines))
					);
					if (Object.keys(edits).length + Object.keys(lineEdits).length === 0) reason = '';
				},
				// the person is told the numbers changed: saving again is their choice, over the new ones
				onError: (error) => {
					if (error instanceof ConflictError) bases = {};
				}
			}
		);
	}

	const failure = $derived.by(() => {
		const error = save.error;
		if (!error) return null;
		// the month is re-read (`invalidateOnError`); what was typed stays, so saving again applies it
		if (error instanceof ConflictError) return $_('targets.set.conflict');
		if (error instanceof ApiError && error.code === 'product_inactive')
			return $_('targets.set.productInactive');
		return describeError(error, { fallback: $_('targets.set.failed') });
	});

	const linesSheet = createDialogState<TargetNode>();
	const spreadSheet = createDialogState();
	const openMonths = $derived(openMonthsOf(thisMonth));
	const quarterLabel = $derived($_('targets.quarter', { values: quarterName(thisMonth) }));

	const columns: DataTableColumn<TargetNode>[] = $derived([
		{
			id: 'name',
			header: $_('targets.set.member'),
			accessor: (n) => n.name,
			primary: true,
			sortable: true
		},
		{
			id: 'last',
			header: $_('targets.set.lastMonth'),
			accessor: (n) => {
				const v = lastTarget.get(n.membership_id);
				return v == null ? '—' : formatMoneyShort(v);
			},
			align: 'end',
			hideBelow: 'md'
		},
		{ id: 'target', header: $_('targets.set.target'), cell: targetCell, align: 'end' },
		{ id: 'products', header: $_('targets.set.products'), cell: productsCell, align: 'end' }
	]);
</script>

{#snippet targetCell(node: TargetNode)}
	<MoneyCell
		label={node.name}
		value={valueOf(node)}
		placeholder={$_('targets.set.none')}
		onChange={(paise) => {
			holdBase(node);
			edits[node.membership_id] = paise;
		}}
	/>
{/snippet}

{#snippet productsCell(node: TargetNode)}
	{@const products = $_('targets.set.productCount', { values: { count: linesOf(node).length } })}
	<!-- the name starts with what the button shows (WCAG 2.5.3), then whose they are -->
	<Button
		size="sm"
		variant="secondary"
		aria-label={$_('targets.set.productsOf', { values: { products, name: node.name } })}
		onclick={() => linesSheet.show(node)}
	>
		{products}
	</Button>
{/snippet}

<section
	aria-label={$_('targets.views.view', { values: { view: 'set' } })}
	class="flex h-full min-h-0 flex-col"
	data-testid="set-targets"
>
	<PaneHeader
		app="reports"
		title={$_('targets.set.heading', { values: { month: formatPeriodLong(chosen) } })}
		wrap
	>
		{#snippet action()}
			{#each [thisMonth, addMonths(thisMonth, 1)] as option (option)}
				<Button
					size="sm"
					variant={option === chosen ? 'primary' : 'secondary'}
					aria-pressed={option === chosen}
					onclick={() => pick(option)}
				>
					{formatPeriodLong(option)}
				</Button>
			{/each}
			{#if mayEditPast}
				<div class="w-44">
					<Select
						label={$_('targets.set.earlier')}
						srLabel
						placeholder={$_('targets.set.earlier')}
						options={pastMonths(calendar).map((m) => ({ value: m, label: formatPeriodLong(m) }))}
						value={past ? chosen : ''}
						onchange={(e) => pick(e.currentTarget.value)}
					/>
				</div>
			{/if}
			<Button size="sm" variant="secondary" disabled={!last.data} onclick={copyLastMonth}>
				{$_('targets.set.copy')}
			</Button>
			<Button
				size="sm"
				variant="secondary"
				disabled={rows.length === 0}
				onclick={() => spreadSheet.show()}
			>
				{$_('targets.set.spread')}
			</Button>
		{/snippet}
	</PaneHeader>

	{#if past}
		<div class="border-border shrink-0 border-b p-3">
			<TextField
				label={$_('targets.set.reason')}
				hint={$_('targets.set.reasonHint')}
				maxlength={500}
				bind:value={reason}
			/>
		</div>
	{/if}

	<div data-part="rows" class="min-h-0 flex-1 overflow-y-auto p-3">
		<DataTable
			{columns}
			data={rows}
			getRowId={(n) => n.membership_id}
			noun="targets"
			query={board}
			caption={$_('targets.set.caption')}
		>
			{#snippet empty()}
				<EmptyState
					icon={TrendingUp}
					title={$_('targets.set.emptyTitle')}
					description={$_('targets.set.emptyDescription')}
				/>
			{/snippet}
		</DataTable>
	</div>

	{#if failure}
		<div class="px-3"><Alert variant="destructive">{failure}</Alert></div>
	{/if}
	<ActionFooter>
		<Button disabled={plans.length === 0 || reasonMissing || save.isPending} onclick={submit}>
			{$_('targets.set.save')}
		</Button>
	</ActionFooter>
</section>

{#if linesSheet.target}
	{@const member = linesSheet.target}
	<ProductLinesSheet
		bind:open={linesSheet.open}
		onOpenChange={linesSheet.onOpenChange}
		member={member.name}
		lines={linesOf(member)}
		onApply={(lines) => {
			// `member` is the row as it was when the sheet opened
			holdBase(member);
			lineEdits[member.membership_id] = lines;
		}}
	/>
{/if}

<SpreadQuarterSheet
	bind:open={spreadSheet.open}
	onOpenChange={spreadSheet.onOpenChange}
	members={rows.filter((n) => n.active).map((n) => ({ id: n.membership_id, name: n.name }))}
	months={openMonths}
	{quarterLabel}
/>

<ConfirmDialog
	bind:open={discard.open}
	onOpenChange={discard.onOpenChange}
	title={$_('targets.set.discard.title')}
	description={$_('targets.set.discard.description', { values: { count: plans.length } })}
	confirmLabel={$_('targets.set.discard.confirm')}
	cancelLabel={$_('targets.set.discard.cancel')}
	variant="warning"
	onConfirm={() => {
		if (discard.target) switchTo(discard.target);
	}}
/>
