/** The one write: the whole rule set. */
import { createResourceMutation } from '#lib/api/mutations.ts';
import * as api from './api';
import { distributionKeys } from './queries';
import type { SetDistributionRulesBody } from './schemas';

export const setDistributionRulesMutation = () =>
	createResourceMutation({
		fn: (v: { body: SetDistributionRulesBody; commandId: string }) =>
			api.setDistributionRules(v.body, v.commandId),
		writes: (_vars, answer) => (answer ? [[distributionKeys.rules(), answer]] : []),
		invalidate: () => [distributionKeys.rules()],
		inlineErrors: true
	});
