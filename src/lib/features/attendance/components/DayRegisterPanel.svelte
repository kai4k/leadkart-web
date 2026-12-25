<script lang="ts">
	/** The day register: every member in reach with that day's status, times and first sign-in. */
	import { parseDate } from '@internationalized/date';
	import ListRow from '#lib/components/data/ListRow.svelte';
	import PagedList from '#lib/components/data/PagedList.svelte';
	import SearchInput from '#lib/components/data/SearchInput.svelte';
	import { DatePicker } from '#lib/components/form/index.ts';
	import { Badge } from '#lib/components/ui/index.ts';
	import { Users } from '#lib/icons/index.ts';
	import { businessDay } from '#lib/utils/business-time.ts';
	import { formatClock } from '#lib/utils/format.ts';
	import { dayRegisterList } from '../queries';
	import type { DayRow } from '../schemas';
	import { dayStatus, daySummaryLine, dayTimes } from '../view-models';
	import MemberDaySheet from './MemberDaySheet.svelte';

	const today = businessDay(new Date());
	let date = $state(today);
	let q = $state('');
	let opened = $state.raw<DayRow | null>(null);

	const list = dayRegisterList(
		() => date,
		() => q
	);

	const times = (r: DayRow) =>
		[dayTimes(r), r.first_sign_in_at && `signed in ${formatClock(r.first_sign_in_at)}`]
			.filter(Boolean)
			.join(' · ');
</script>

<div class="stack">
	<div class="flex flex-wrap items-end gap-3">
		<DatePicker
			label="Day"
			valueString={date}
			onValueStringChange={(v) => (date = v || today)}
			maxValue={parseDate(today)}
		/>
		<SearchInput value={q} onSearch={(v) => (q = v)} label="Search members" />
	</div>
	{#if list.meta}
		<p class="text-muted-foreground" data-testid="day-summary">
			{daySummaryLine(list.meta.by_status)}
		</p>
	{/if}
	<PagedList
		{list}
		noun="members"
		testId="day-register"
		rowKey={(r) => r.member.id}
		empty={{ icon: Users, title: 'No members', description: 'Nobody matches this day and search.' }}
	>
		{#snippet row(r)}
			<ListRow onclick={() => (opened = r)}>
				{#snippet title()}{r.member.name}{/snippet}
				{#snippet sub()}{[r.member.designation, r.member.department]
						.filter(Boolean)
						.join(' · ')}{/snippet}
				{#snippet meta()}{times(r)}{/snippet}
				{#snippet trailing()}
					<Badge variant={dayStatus(r.status).variant}>{dayStatus(r.status).label}</Badge>
				{/snippet}
			</ListRow>
		{/snippet}
	</PagedList>
</div>

{#if opened}
	<MemberDaySheet row={opened} {date} onClose={() => (opened = null)} />
{/if}
