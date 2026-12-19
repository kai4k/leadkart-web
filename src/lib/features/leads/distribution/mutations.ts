/** The one write: the whole rule set. */
import { createResourceMutation } from '#lib/api/mutations.ts';
import { createCommandIds } from '#lib/utils/command-id.ts';
import * as api from './api';
import { distributionKeys } from './queries';
import type { SetDistributionRulesBody } from './schemas';

export const setDistributionRulesMutation = () => {
	// follows the latest save only: a set saved, replaced and saved again is a new command, or Go would replay the first
	// answer without applying it
	const commandIds = createCommandIds();
	return createResourceMutation({
		fn: async (body: SetDistributionRulesBody) => {
			const answer = await api.setDistributionRules(body, commandIds.idFor(body));
			commandIds.settled();
			return answer;
		},
		writes: (_vars, answer) => (answer ? [[distributionKeys.rules(), answer]] : []),
		invalidate: () => [distributionKeys.rules()],
		inlineErrors: true
	});
};
