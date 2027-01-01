<script lang="ts">
	/**
	 * The company's workday rules: when the day starts, how late counts, what makes a half or full day, and the weekly
	 * offs. Changing them needs `people.configure`.
	 */
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { FormDialog, Select, TextField } from '#lib/components/form/index.ts';
	import CheckboxGroup from '#lib/components/form/CheckboxGroup.svelte';
	import { Button } from '#lib/components/ui/index.ts';
	import DescriptionList from '#lib/components/ui/DescriptionList.svelte';
	import { P, session } from '#lib/features/auth/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { saveWorkdayPolicyMutation, workdayPolicyQuery } from '../queries';
	import { rulesFormSchema } from '../schemas';
	import {
		clockOf,
		MONTHS,
		rulesForm,
		rulesPatch,
		SATURDAY_WEEKS,
		saturdayNames,
		WEEKDAYS,
		weekdayNames
	} from '../view-models';

	const query = workdayPolicyQuery();
	const save = saveWorkdayPolicyMutation();
	const canManage = $derived(session.can(P.peopleConfigure));
	let open = $state(false);
	useResetOnChange(() => open, save);

	const days = WEEKDAYS.map((label, i) => ({ id: String(i), label }));
	const weeks = SATURDAY_WEEKS.map((label, i) => ({
		id: String(i + 1),
		label: `${label} Saturday`
	}));
	const MINUTE_FIELDS = [
		['late_grace_minutes', 'Late after (minutes past start)'],
		['half_day_min_minutes', 'Half day from (minutes worked)'],
		['full_day_min_minutes', 'Full day from (minutes worked)']
	] as const;
</script>

<section class="stack" aria-label="Workday rules">
	<QueryState {query} noun="workday rules">
		{#snippet children(policy)}
			{#if canManage}
				<div class="flex justify-end">
					<Button size="sm" onclick={() => (open = true)}>Edit rules</Button>
				</div>
			{/if}
			<DescriptionList
				items={[
					{ label: 'Day starts', value: clockOf(policy.work_start_minute) },
					{ label: 'Late after', value: `${policy.late_grace_minutes} minutes` },
					{ label: 'Half day from', value: `${policy.half_day_min_minutes} minutes` },
					{ label: 'Full day from', value: `${policy.full_day_min_minutes} minutes` },
					{ label: 'Weekly off', value: weekdayNames(policy.weekly_off_weekdays) },
					{ label: 'Saturdays off', value: saturdayNames(policy.saturday_off_weeks) },
					{ label: 'Leave year starts', value: MONTHS[policy.leave_year_start_month - 1]?.label }
				]}
			/>
			<FormDialog
				{open}
				onOpenChange={(o) => (open = o)}
				title="Edit workday rules"
				description="They apply from today. Days already recorded keep their marks."
				submitLabel="Save rules"
				schema={rulesFormSchema}
				initial={() => rulesForm(policy)}
				onSubmit={async (values) => {
					await save.mutateAsync(rulesPatch(values));
				}}
				formId="workday-rules-form"
				errorLines={{
					409: 'Someone else changed the rules. Close and open it again to edit the latest ones.'
				}}
				validateOn="blur"
			>
				{#snippet fields(form)}
					<TextField
						label="Day starts"
						name="work_start"
						type="time"
						required
						bind:value={() => form.values.work_start ?? '', (v) => (form.values.work_start = v)}
						error={form.errors.work_start}
					/>
					{#each MINUTE_FIELDS as [name, label] (name)}
						<TextField
							{label}
							{name}
							inputmode="numeric"
							required
							bind:value={() => form.values[name] ?? '', (v) => (form.values[name] = v)}
							error={form.errors[name]}
						/>
					{/each}
					<Select
						label="Leave year starts"
						name="leave_year_start_month"
						bind:value={
							() => form.values.leave_year_start_month ?? '',
							(v) => (form.values.leave_year_start_month = v)
						}
						options={MONTHS}
						error={form.errors.leave_year_start_month}
					/>
					<CheckboxGroup
						label="Weekly off"
						options={days}
						bind:value={
							() => form.values.weekly_off_weekdays ?? [],
							(v) => (form.values.weekly_off_weekdays = v)
						}
						error={form.errors.weekly_off_weekdays}
					/>
					<CheckboxGroup
						label="Saturdays off"
						options={weeks}
						bind:value={
							() => form.values.saturday_off_weeks ?? [],
							(v) => (form.values.saturday_off_weeks = v)
						}
						error={form.errors.saturday_off_weeks}
					/>
				{/snippet}
			</FormDialog>
		{/snippet}
	</QueryState>
</section>
