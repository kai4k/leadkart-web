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
	import { rupeesToPaise } from '#lib/utils/money.ts';
	import { spreadQuarterMutation } from '../queries';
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
	const schema = $derived(
		z.object({
			// a schema's message is a catalogue key: the field's renderer says it (fieldMessageText)
			member: z.string().min(1, 'targets.errors.chooseMember'),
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
			months: [...months]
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
