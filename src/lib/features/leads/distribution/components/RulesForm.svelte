<script lang="ts">
	/** The whole rule set, edited and saved at once: Go replaces it whole, with the reason in its history. */
	import { createRowSubmit } from '#lib/api/command-submit.ts';
	import { toast } from 'svelte-sonner';
	import ActionFooter from '#lib/components/form/ActionFooter.svelte';
	import FormOutcome from '#lib/components/form/FormOutcome.svelte';
	import { Combobox, NumberInput, TextareaField } from '#lib/components/form/index.ts';
	import * as Field from '#lib/components/ui/field/index.ts';
	import { Button } from '#lib/components/ui/index.ts';
	import { useForm } from '#lib/hooks/use-form.svelte.ts';
	import { useLeaveGuard } from '#lib/hooks/use-leave-guard.svelte.ts';
	import { createMemberPicker } from '#lib/features/users/index.ts';
	import { setDistributionRulesMutation } from '../mutations';
	import {
		MAX_RULES,
		rulesFormSchema,
		type DistributionRule,
		type DistributionRules
	} from '../schemas';
	import { moveRule, newRule, rulesBody, rulesValues } from '../view-models';
	import RuleEditor from './RuleEditor.svelte';

	type Props = { current: DistributionRules; nameOf: (id: string) => string };
	let { current, nameOf }: Props = $props();

	const mutation = setDistributionRulesMutation();
	const submit = createRowSubmit(mutation, () => current);
	const fallback = createMemberPicker('lead', { activeOnly: true });
	// the form starts from what was read: a later refetch must not overwrite what is being typed
	// svelte-ignore state_referenced_locally
	const form = useForm(rulesFormSchema, rulesValues(current), { open: () => true });
	let saved = $state(JSON.stringify(form.values));
	const dirty = $derived(JSON.stringify(form.values) !== saved);
	useLeaveGuard(() => dirty);

	let nextKey = form.values.rules.length;
	const add = (kind: DistributionRule['kind']) =>
		(form.values.rules = [...form.values.rules, newRule(kind, nextKey++)]);
	/** A rule's messages are filed by its position, so they go when positions change. */
	function reorder(rules: typeof form.values.rules) {
		form.clearErrors();
		form.values.rules = rules;
	}

	async function onSubmit(event: SubmitEvent) {
		await form.submit(event, async (values) => {
			const answer = await submit({ body: rulesBody(values) });
			form.reset(answer ? rulesValues(answer) : { ...$state.snapshot(form.values), reason: '' });
			nextKey = form.values.rules.length;
			saved = JSON.stringify(form.values);
			toast.success('Rules saved.');
		});
	}
</script>

<form class="stack stack-relaxed" onsubmit={onSubmit} novalidate>
	<FormOutcome error={form.bannerError} />
	{#if form.values.rules.length === 0}
		<p class="body-sm text-muted-foreground">
			No rules yet. Leads stay unassigned until someone hands them out. Add the first rule below.
		</p>
	{/if}
	{#each form.values.rules as rule, i (rule.key)}
		<RuleEditor
			bind:rule={() => rule, (next) => (form.values.rules[i] = next)}
			index={i}
			last={i === form.values.rules.length - 1}
			errors={form.errors}
			{nameOf}
			onMove={(by) => reorder(moveRule(form.values.rules, i, by))}
			onRemove={() => reorder(form.values.rules.filter((other) => other.key !== rule.key))}
		/>
	{/each}
	<div class="flex flex-wrap gap-2">
		<Button
			variant="secondary"
			disabled={form.values.rules.length >= MAX_RULES}
			onclick={() => add('territory')}
		>
			Add territory rule
		</Button>
		<Button
			variant="secondary"
			disabled={form.values.rules.length >= MAX_RULES}
			onclick={() => add('round_robin')}
		>
			Add round-robin rule
		</Button>
	</div>
	{#if form.errors.rules}
		<Field.Error>{form.errors.rules}</Field.Error>
	{/if}

	<NumberInput
		label="Open leads per person"
		name="cap_open_leads"
		hint="Someone with this many open leads is skipped. Leave empty for no limit."
		min={1}
		bind:value={form.values.cap_open_leads}
		error={form.errors.cap_open_leads}
	/>
	<Combobox
		label="Fallback person"
		name="fallback_membership_id"
		placeholder="Type a name"
		hint="Takes a lead no rule can place."
		clearable
		options={fallback.options}
		bind:value={form.values.fallback_membership_id}
		selectedLabel={form.values.fallback_membership_id
			? nameOf(form.values.fallback_membership_id)
			: undefined}
		onInput={(q) => fallback.setQuery(q)}
		loading={fallback.loading}
		emptyState={fallback.emptyState}
		error={form.errors.fallback_membership_id}
	/>
	<NumberInput
		label="First call due within (hours)"
		name="first_call_hours"
		hint="From 1 to 720."
		min={1}
		max={720}
		bind:value={form.values.first_call_hours}
		error={form.errors.first_call_hours}
	/>
	<TextareaField
		label="Reason for the change"
		name="reason"
		hint="Kept in the company's history."
		maxlength={500}
		required
		bind:value={form.values.reason}
		error={form.errors.reason}
	/>
	<ActionFooter>
		<Button type="submit" disabled={form.isSubmitting}>Save rules</Button>
	</ActionFooter>
</form>
