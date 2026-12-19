<script lang="ts">
	/** One rule: where it applies (a territory rule) and who takes its leads. */
	import { Icon, ChevronDown, ChevronUp } from '#lib/icons/index.ts';
	import PickList from '#lib/components/form/PickList.svelte';
	import { TagInput } from '#lib/components/form/index.ts';
	import * as Field from '#lib/components/ui/field/index.ts';
	import { Button } from '#lib/components/ui/index.ts';
	import { GST_STATE_OPTIONS, stateText } from '#lib/utils/gst-states.ts';
	import MemberPicks from '../../components/MemberPicks.svelte';
	import { MAX_PER_GROUP, type RuleFormValues } from '../schemas';
	import { RULE_KIND_LABEL } from '../view-models';

	type Props = {
		rule: RuleFormValues;
		index: number;
		last: boolean;
		errors: Record<string, string | undefined>;
		nameOf: (id: string) => string;
		onMove: (by: -1 | 1) => void;
		onRemove: () => void;
	};
	let { rule = $bindable(), index, last, errors, nameOf, onMove, onRemove }: Props = $props();

	const name = $derived(`rules[${index}]`);
	const number = $derived(index + 1);
	const pincodeRefusal = (tag: string) =>
		/^\d{1,6}$/.test(tag) ? null : 'Use the first 1 to 6 digits of a pincode.';
</script>

<fieldset {name} class="border-border stack rounded-md border p-4">
	<legend class="px-1 font-medium">Rule {number}: {RULE_KIND_LABEL[rule.kind]}</legend>
	{#if errors[name]}
		<Field.Error>{errors[name]}</Field.Error>
	{/if}
	{#if rule.kind === 'territory'}
		<TagInput
			label="Pincodes starting with"
			name={`${name}.pincode_prefixes`}
			hint="The first digits are enough: 411 covers Pune."
			maxTags={MAX_PER_GROUP}
			validateTag={pincodeRefusal}
			bind:value={rule.pincode_prefixes}
			error={errors[`${name}.pincode_prefixes`]}
		/>
		<TagInput
			label="Districts"
			name={`${name}.districts`}
			maxTags={MAX_PER_GROUP}
			bind:value={rule.districts}
			error={errors[`${name}.districts`]}
		/>
		<PickList
			label="States"
			name={`${name}.states`}
			placeholder="Type a state"
			options={GST_STATE_OPTIONS}
			value={rule.states}
			onValueChange={(next) => (rule.states = next)}
			labelOf={stateText}
			error={errors[`${name}.states`]}
		/>
	{/if}
	<MemberPicks
		label={rule.kind === 'territory' ? 'People' : 'People who take turns'}
		name={`${name}.members`}
		value={rule.members}
		onValueChange={(next) => (rule.members = next)}
		{nameOf}
		error={errors[`${name}.members`]}
	/>
	<div class="flex flex-wrap items-center gap-2">
		<Button
			variant="ghost"
			size="icon-sm"
			aria-label={`Move rule ${number} up`}
			disabled={index === 0}
			onclick={() => onMove(-1)}
		>
			<Icon icon={ChevronUp} size="sm" />
		</Button>
		<Button
			variant="ghost"
			size="icon-sm"
			aria-label={`Move rule ${number} down`}
			disabled={last}
			onclick={() => onMove(1)}
		>
			<Icon icon={ChevronDown} size="sm" />
		</Button>
		<Button variant="ghost" size="sm" aria-label={`Remove rule ${number}`} onclick={onRemove}>
			Remove rule
		</Button>
	</div>
</fieldset>
