/** Rules as the page shows them, and the form's values as the write sends them. */
import { stateText } from '#lib/utils/gst-states.ts';
import type {
	DistributionRule,
	DistributionRules,
	RuleFormValues,
	RulesFormValues,
	SetDistributionRulesBody
} from './schemas';

export const RULE_KIND_LABEL: Record<DistributionRule['kind'], string> = {
	territory: 'Territory',
	round_robin: 'Round-robin'
};

export const newRule = (kind: DistributionRule['kind'], key: number): RuleFormValues => ({
	key,
	kind,
	pincode_prefixes: [],
	districts: [],
	states: [],
	members: []
});

export const rulesValues = (current: DistributionRules): RulesFormValues => ({
	rules: current.rules.map((rule, key) => ({
		key,
		kind: rule.kind,
		pincode_prefixes: [...rule.pincode_prefixes],
		districts: [...rule.districts],
		states: [...rule.states],
		members: [...rule.members]
	})),
	cap_open_leads: current.cap_open_leads,
	fallback_membership_id: current.fallback_membership_id ?? '',
	first_call_hours: current.first_call_hours,
	reason: ''
});

/** Rules are tried top to bottom, so their order is part of what is saved. */
export function moveRule<T>(rules: readonly T[], from: number, by: -1 | 1): T[] {
	const to = from + by;
	const next = [...rules];
	if (to < 0 || to >= next.length) return next;
	[next[from], next[to]] = [next[to] as T, next[from] as T];
	return next;
}

export const rulesBody = (values: RulesFormValues): SetDistributionRulesBody => ({
	rules: values.rules.map((rule) => ({
		kind: rule.kind,
		pincode_prefixes: rule.pincode_prefixes,
		districts: rule.districts,
		states: rule.states,
		members: rule.members
	})),
	cap_open_leads: values.cap_open_leads,
	fallback_membership_id: values.fallback_membership_id || null,
	first_call_hours: values.first_call_hours,
	reason: values.reason.trim()
});

/** Everyone the saved set names, for their display names. */
export const namedMembers = (current: DistributionRules): string[] =>
	[
		...current.rules.flatMap((rule) => rule.members),
		current.fallback_membership_id,
		current.updated_by_membership_id
	].filter((id): id is string => Boolean(id));

const hoursText = (hours: number) => (hours === 1 ? '1 hour' : `${hours} hours`);

/** The settings under the rules, as facts for a reader who may not change them. */
export const settingFacts = (current: DistributionRules, nameOf: (id: string) => string) => [
	{ label: 'Open leads per person', value: current.cap_open_leads?.toString() ?? 'No limit' },
	{
		label: 'Fallback person',
		value: current.fallback_membership_id ? nameOf(current.fallback_membership_id) : 'Nobody'
	},
	{
		label: 'First call due within',
		value: current.first_call_hours === null ? 'Not set' : hoursText(current.first_call_hours)
	}
];

export function ruleFacts(rule: DistributionRule, nameOf: (id: string) => string) {
	const areas = [
		{ label: 'Pincodes starting', value: rule.pincode_prefixes.join(', ') },
		{ label: 'Districts', value: rule.districts.join(', ') },
		{ label: 'States', value: rule.states.map(stateText).join(', ') }
	].filter((fact) => fact.value !== '');
	return [...areas, { label: 'People', value: rule.members.map(nameOf).join(', ') }];
}
