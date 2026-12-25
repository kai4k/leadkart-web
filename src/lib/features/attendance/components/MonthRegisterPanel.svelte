<script lang="ts">
	/** A month of attendance: one's own, or every member in reach, a code per day and the month's totals. */
	import PagedList from '#lib/components/data/PagedList.svelte';
	import SearchInput from '#lib/components/data/SearchInput.svelte';
	import { Select } from '#lib/components/form/index.ts';
	import { Badge } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { Calendar } from '#lib/icons/index.ts';
	import { monthRegisterList } from '../queries';
	import type { MonthBox } from '../schemas';
	import { monthDayCell, monthTotals, recentMonths, weekday } from '../view-models';

	const months = recentMonths(new Date());
	const reads = $derived(session.canAny(P.peopleAttendanceReadTeam, P.peopleAttendanceReadAll));
	let month = $state(months[0].value);
	let box = $state<MonthBox>(
		session.can(P.peopleAttendanceRecord) ||
			!session.canAny(P.peopleAttendanceReadTeam, P.peopleAttendanceReadAll)
			? 'mine'
			: 'all'
	);
	let q = $state('');

	const list = monthRegisterList(
		() => month,
		() => box,
		() => q
	);
</script>

<div class="stack">
	<div class="flex flex-wrap items-end gap-3">
		<Select label="Month" bind:value={month} options={months} />
		{#if reads}
			<Select
				label="Show"
				bind:value={() => box, (v) => (box = v as MonthBox)}
				options={[
					{ value: 'mine', label: 'My month' },
					{ value: 'all', label: 'Everyone' }
				]}
			/>
			{#if box === 'all'}
				<SearchInput value={q} onSearch={(v) => (q = v)} label="Search members" />
			{/if}
		{/if}
	</div>
	<p class="text-muted-foreground">
		P present, L late, H half day, A absent, OL on leave, HL half-day leave, HO holiday, WO weekly
		off
	</p>
	{#if box === 'all' && list.meta}
		<p data-testid="month-summary">{monthTotals(list.meta)}</p>
	{/if}
	<PagedList
		{list}
		noun="members"
		testId="month-register"
		rowKey={(r) => r.member.id}
		empty={{ icon: Calendar, title: 'No attendance', description: 'Nothing for this month.' }}
	>
		{#snippet row(r)}
			<div class="stack stack-tight py-2">
				<h2>{r.member.name}</h2>
				<p class="text-muted-foreground">{monthTotals(r)}</p>
				<ol class="flex flex-wrap gap-1">
					{#each r.days.map(monthDayCell) as cell (cell.date)}
						<li title={cell.label}>
							<Badge variant={cell.variant}>
								<span aria-hidden="true">{weekday(cell.date)} {cell.day} {cell.code}</span>
								<span class="sr-only">{cell.label}</span>
							</Badge>
						</li>
					{/each}
				</ol>
			</div>
		{/snippet}
	</PagedList>
</div>
