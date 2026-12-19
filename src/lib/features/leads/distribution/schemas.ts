/** Distribution rules (`/v1/crm/distribution-rules`): who a new lead goes to. */
import { z } from 'zod';
import { reasonField } from '#lib/api/request-schema.ts';

const ruleKind = z.enum(['territory', 'round_robin']);

const ruleSchema = z.object({
	kind: ruleKind,
	pincode_prefixes: z.array(z.string()),
	districts: z.array(z.string()),
	states: z.array(z.string()),
	members: z.array(z.string())
});

export const distributionRulesSchema = z.object({
	rules: z.array(ruleSchema),
	cap_open_leads: z.number().int().nullable(),
	fallback_membership_id: z.string().nullable(),
	first_call_hours: z.number().int().nullable(),
	updated_at: z.string().nullable(),
	updated_by_membership_id: z.string().nullable(),
	version: z.number().int()
});

export type DistributionRules = z.infer<typeof distributionRulesSchema>;
export type DistributionRule = z.infer<typeof ruleSchema>;

/** Go's limits (`internal/crm/domain/distribution`). */
export const MAX_RULES = 20;
export const MAX_PER_GROUP = 100;
export const MAX_MEMBERS_PER_RULE = 50;

/**
 * The page's form. A refusal inside a rule is filed under the name Go uses (`rules[0].members`), so the client's and
 * the server's messages land on the same control.
 */
export const rulesFormSchema = z
	.object({
		rules: z.array(ruleSchema.extend({ key: z.number() })).max(MAX_RULES),
		cap_open_leads: z.number().int().min(1, 'form.errors.atLeastOne').nullable(),
		fallback_membership_id: z.string(),
		first_call_hours: z
			.number()
			.int()
			.min(1, 'form.errors.atLeastOne')
			.max(720, 'form.tooLarge')
			.nullable(),
		reason: reasonField
	})
	.superRefine((values, ctx) => {
		values.rules.forEach((rule, i) => {
			if (rule.members.length === 0) {
				ctx.addIssue({
					code: 'custom',
					path: [`rules[${i}].members`],
					message: 'form.errors.pickPerson'
				});
			}
			if (rule.members.length > MAX_MEMBERS_PER_RULE) {
				ctx.addIssue({
					code: 'custom',
					path: [`rules[${i}].members`],
					message: 'form.errors.tooMany'
				});
			}
			const areas = rule.pincode_prefixes.length + rule.districts.length + rule.states.length;
			if (rule.kind === 'territory' && areas === 0) {
				ctx.addIssue({
					code: 'custom',
					path: [`rules[${i}]`],
					message: 'form.errors.territoryArea'
				});
			}
		});
	});

export type RulesFormValues = z.input<typeof rulesFormSchema>;
export type RuleFormValues = RulesFormValues['rules'][number];

export type SetDistributionRulesBody = {
	rules: DistributionRule[];
	cap_open_leads: number | null;
	fallback_membership_id: string | null;
	first_call_hours: number | null;
	reason: string;
};
