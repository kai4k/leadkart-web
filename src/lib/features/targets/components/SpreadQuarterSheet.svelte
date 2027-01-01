<script lang="ts">
	/**
	 * Spread a quarter: one member's quarter target, split evenly over the quarter's months that are not past (the
	 * remainder goes to the last), saved in one call: every month or none. A month that changed meanwhile refuses the
	 * whole spread (409) and its board is re-read; the sheet says so and nothing was saved.
	 */
	import { _ } from 'svelte-i18n';
	import { z } from 'zod';
	import { FormSheet, NumberInput, Select } from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { formatMoneyShort, formatPeriodLong } from '#lib/utils/format.ts';
	import { rupeesToPaise } from '#lib/utils/money.ts';
	import { spreadQuarterMutation, targetsBoardQuery } from '../queries';
	import type { Period } from '../schemas';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		members: readonly { id: string; name: string }[];
		/** the quarter's months that are not past, in order */
		months: readonly Period[];
		quarterLabel: string;
	};
	let { open = $bindable(false), onOpenChange, members, months, quarterLabel }: Props = $props();

	const mutation = spreadQuarterMutation($_('targets.spread.saved'));
	useResetOnChange(() => open, mutation);
	// the boards of the months (a quarter has three at most): what is shown, and the versions sent, are theirs
	const boards = [0, 1, 2].map((i) =>
		targetsBoardQuery(() => {
			const month = months[i];
			return open && month ? { from: month, to: month } : null;
		})
	);
	const planOf = (i: number, member: string) =>
		boards[i]?.data?.nodes.find((n) => n.membership_id === member);
	const schema = $derived(
		z.object({
			// a schema's message is a catalogue key: the field's renderer says it (fieldMessageText)
			member: z
				.string()
				.min(1, 'targets.errors.chooseMember')
				// the versions to send are those of the boards shown, so each month's has to be read
				.refine(() => months.every((_month, i) => boards[i]?.data), 'targets.errors.monthsNotRead'),
			total: z.number({ error: 'targets.errors.enterTotal' }).min(1, 'targets.errors.enterTotal')
		})
	);
</script>

<FormSheet
	bind:open
	{onOpenChange}
	title={$_('targets.spread.title')}
	description={$_('targets.spread.description', {
		values: { quarter: quarterLabel, count: months.length }
	})}
	submitLabel={$_('targets.spread.submit')}
	{schema}
	initial={() => ({ member: '', total: 0 })}
	onSubmit={async (values) => {
		await mutation.mutateAsync({
			membershipId: values.member,
			totalPaise: rupeesToPaise(values.total),
			months: [...months],
			versions: months.map((_month, i) => planOf(i, values.member)?.version ?? 0)
		});
	}}
	formId="spread-quarter-form"
	errorLines={{ 409: $_('targets.spread.conflict') }}
>
	{#snippet fields(form)}
		<Select
			label={$_('targets.spread.member')}
			name="member"
			options={members.map((m) => ({ value: m.id, label: m.name }))}
			bind:value={form.values.member}
			error={form.errors.member}
		/>
		{#if form.values.member}
			<ul class="text-sm">
				{#each months as month, i (month)}
					{@const paise = planOf(i, form.values.member)?.target_paise}
					{#if boards[i]?.data}
						<li>
							{$_('targets.spread.current', {
								values: {
									month: formatPeriodLong(month),
									value: paise == null ? $_('targets.set.none') : formatMoneyShort(paise)
								}
							})}
						</li>
					{/if}
				{/each}
			</ul>
		{/if}
		<NumberInput
			label={$_('targets.spread.total')}
			prefix="₹"
			min={0}
			step={10000}
			bind:value={() => form.values.total, (v) => (form.values.total = v ?? 0)}
			error={form.errors.total}
		/>
	{/snippet}
</FormSheet>
