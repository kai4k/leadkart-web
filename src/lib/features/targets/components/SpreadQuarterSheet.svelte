<script lang="ts">
	/**
	 * Spread a quarter: one member's quarter target, split evenly over the quarter's months that are not past (the
	 * remainder goes to the last). Each month is saved on its own, so a month that changed meanwhile is refused with
	 * the others kept.
	 */
	import { z } from 'zod';
	import { FormSheet, NumberInput, Select } from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { spreadQuarterMutation } from '../queries';
	import type { Period } from '../schemas';
	import { rupeesToPaise } from '../view-models';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		members: readonly { id: string; name: string }[];
		/** the quarter's months that are not past, in order */
		months: readonly Period[];
		quarterLabel: string;
	};
	let { open = $bindable(false), onOpenChange, members, months, quarterLabel }: Props = $props();

	const mutation = spreadQuarterMutation();
	useResetOnChange(() => open, mutation);
	const schema = z.object({
		member: z.string().min(1, 'Choose a member'),
		total: z.number({ error: 'Enter the quarter target' }).min(1, 'Enter the quarter target')
	});
</script>

<FormSheet
	bind:open
	{onOpenChange}
	title="Spread a quarter"
	description="{quarterLabel}: the amount is split evenly over {months.length} {months.length === 1
		? 'month'
		: 'months'} still open."
	submitLabel="Spread"
	{schema}
	initial={() => ({ member: '', total: 0 })}
	onSubmit={async (values) => {
		await mutation.mutateAsync({
			membershipId: values.member,
			totalPaise: rupeesToPaise(values.total) ?? 0,
			months: [...months]
		});
	}}
	formId="spread-quarter-form"
>
	{#snippet fields(form)}
		<Select
			label="Member"
			name="member"
			options={members.map((m) => ({ value: m.id, label: m.name }))}
			bind:value={form.values.member}
			error={form.errors.member}
		/>
		<NumberInput
			label="Quarter target"
			prefix="₹"
			min={0}
			step={10000}
			bind:value={() => form.values.total, (v) => (form.values.total = v ?? 0)}
			error={form.errors.total}
		/>
	{/snippet}
</FormSheet>
