<script lang="ts">
	/** Leave balances of one leave year: one's own, then (a reader) every member in reach. */
	import ListRow from '#lib/components/data/ListRow.svelte';
	import PagedList from '#lib/components/data/PagedList.svelte';
	import SearchInput from '#lib/components/data/SearchInput.svelte';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { Select } from '#lib/components/form/index.ts';
	import { Button, DescriptionList } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { Users } from '#lib/icons/index.ts';
	import { currentYear } from '#lib/utils/format.ts';
	import { balanceRegisterList, balancesQuery } from '../queries';
	import type { BalanceRow } from '../schemas';
	import { available, balanceLine } from '../view-models';
	import AdjustBalanceDialog from './AdjustBalanceDialog.svelte';

	const reads = $derived(session.canAny(P.peopleLeaveReadTeam, P.peopleLeaveReadAll));
	// a member adjusts nobody's balance but another's
	const adjusts = $derived(session.can(P.peopleConfigure));

	// unset until chosen: only Go knows which leave year today falls in
	let year = $state<number>();
	let q = $state('');
	let adjusting = $state.raw<BalanceRow['member'] | null>(null);

	const own = balancesQuery(() => year);
	const register = balanceRegisterList(
		() => year,
		() => q
	);
	const shown = $derived(year ?? own.data?.year ?? register.meta?.year ?? currentYear());
	const years = $derived(
		[shown - 1, shown, shown + 1].map((y) => ({ value: String(y), label: String(y) }))
	);
</script>

<div class="stack">
	<Select
		label="Leave year starting in"
		bind:value={() => String(shown), (v) => (year = Number(v))}
		options={years}
	/>

	<section class="stack" aria-label="My balance">
		<h2>My balance</h2>
		<QueryState query={own} noun="leave balance">
			{#snippet children(data)}
				<DescriptionList
					items={data.types
						.filter((t) => t.active)
						.map((t) => {
							const b = data.balances.find((x) => x.leave_type_id === t.id);
							return {
								label: t.name,
								value: [available(b, t), b && balanceLine(b)].filter(Boolean).join('\n'),
								multiline: true
							};
						})}
				/>
			{/snippet}
		</QueryState>
	</section>

	{#if reads}
		<section class="stack" aria-label="Team balances">
			<h2>Team balances</h2>
			<SearchInput value={q} onSearch={(v) => (q = v)} label="Search members" />
			<PagedList
				list={register}
				noun="members"
				testId="leave-balances"
				rowKey={(r) => r.member.id}
				empty={{ icon: Users, title: 'No members', description: 'Nobody matches this search.' }}
			>
				{#snippet row(r)}
					<ListRow wrap>
						{#snippet title()}{r.member.name}{/snippet}
						{#snippet sub()}{(register.meta?.types ?? [])
								.filter((t) => t.active)
								.map(
									(t) =>
										`${t.code}: ${available(
											r.balances.find((b) => b.leave_type_id === t.id),
											t
										)}`
								)
								.join(' · ')}{/snippet}
						{#snippet trailing()}
							{#if adjusts && r.member.id !== session.principal?.membershipId}
								<Button
									size="sm"
									variant="ghost"
									aria-label="Adjust {r.member.name}"
									onclick={() => (adjusting = r.member)}
								>
									Adjust
								</Button>
							{/if}
						{/snippet}
					</ListRow>
				{/snippet}
			</PagedList>
		</section>
	{/if}
</div>

{#if adjusting && register.meta}
	<AdjustBalanceDialog
		member={adjusting}
		types={register.meta.types}
		year={register.meta.year}
		onClose={() => (adjusting = null)}
	/>
{/if}
