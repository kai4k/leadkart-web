<script lang="ts">
	/**
	 * The "Set targets" grid: one money field per member of the caller's team for one month, with "Copy last
	 * month" and the pane's one action, "Save targets". Go decides who is eligible (members strictly inside the
	 * caller's scope, never the caller) and answers the saved board; a plan changed meanwhile is a 409 that names
	 * the member and sends the caller back to the numbers as they are now. Only the plans that changed are sent,
	 * each with the version it was read at.
	 */
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import ActionFooter from '#lib/components/form/ActionFooter.svelte';
	import { NumberInput } from '#lib/components/form/index.ts';
	import { Alert, AppPebble, Button, EmptyState } from '#lib/components/ui/index.ts';
	import { APP_ICONS } from '#lib/config/nav-icons.ts';
	import { describeError } from '#lib/api/errors.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { TrendingUp } from '#lib/icons/index.ts';
	import { formatMonthLong } from '#lib/utils/format.ts';
	import { saveTargetsMutation, targetsBoardQuery } from '../queries';
	import type { Period, TargetNode } from '../schemas';
	import { addMonths, changedPlans, monthOf, paiseToRupees, rupeesToPaise } from '../view-models';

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

	// what the person typed, by member (rupees); a field they did not touch shows what is stored
	let edits = $state<Record<string, number | null>>({});
	const shown = (node: TargetNode) =>
		node.membership_id in edits ? edits[node.membership_id] : paiseToRupees(node.target_paise);
	const plans = $derived(
		changedPlans(
			rows,
			new Map(Object.entries(edits).map(([id, rupees]) => [id, rupeesToPaise(rupees ?? null)]))
		)
	);

	function copyLastMonth() {
		const previous = new Map(
			(last.data?.nodes ?? []).map((n) => [n.membership_id, n.target_paise])
		);
		edits = Object.fromEntries(
			rows.map((n) => [n.membership_id, paiseToRupees(previous.get(n.membership_id) ?? null)])
		);
	}
	function pick(option: Period) {
		month = option;
		edits = {};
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

	function submit() {
		// the answer is the month's board, so the fields show what is stored again
		save.mutate({ period: chosen, body: { plans } }, { onSuccess: () => (edits = {}) });
	}
	const monthLabel = (period: Period) =>
		formatMonthLong(new Date(Number(period.slice(0, 4)), Number(period.slice(5)) - 1, 1));
</script>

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
	</header>

	<div data-part="rows" class="min-h-0 flex-1 overflow-y-auto p-3">
		<QueryState query={board} noun="targets" isEmpty={() => rows.length === 0}>
			{#snippet empty()}
				<EmptyState
					icon={TrendingUp}
					title="Nobody to set targets for"
					description="The members who report to you appear here."
				/>
			{/snippet}
			<ul class="m-0 flex list-none flex-col gap-3 p-0">
				{#each rows as node (node.membership_id)}
					<li data-testid={`target-field-${node.membership_id}`}>
						<NumberInput
							bind:value={() => shown(node) ?? null, (v) => (edits[node.membership_id] = v)}
							label={node.name}
							prefix="₹"
							min={0}
							step={1000}
							placeholder="No target"
						/>
					</li>
				{/each}
			</ul>
		</QueryState>
	</div>

	{#if failure}
		<div class="px-3"><Alert variant="destructive">{failure}</Alert></div>
	{/if}
	<ActionFooter>
		<Button disabled={plans.length === 0 || save.isPending} onclick={submit}>Save targets</Button>
	</ActionFooter>
</section>
