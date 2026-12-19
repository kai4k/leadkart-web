/** The one write: the whole rule set. */
import { createResourceMutation } from '#lib/api/mutations.ts';
import { createCommandIds } from '#lib/utils/command-ids.ts';
import * as api from './api';
import { distributionKeys } from './queries';
import type { SetDistributionRulesBody } from './schemas';

export const setDistributionRulesMutation = () => {
	const commandIds = createCommandIds();
	return createResourceMutation({
		fn: (body: SetDistributionRulesBody) =>
			commandIds.run(JSON.stringify(body), (id) => api.setDistributionRules(body, id)),
		writes: (_vars, answer) => (answer ? [[distributionKeys.rules(), answer]] : []),
		invalidate: () => [distributionKeys.rules()],
		inlineErrors: true
	});
};
