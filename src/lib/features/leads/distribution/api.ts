/** Gateway for the company's distribution rules. */
import { api, type LoadTransport } from '#lib/api/bff-client.ts';
import { distributionRulesSchema, type SetDistributionRulesBody } from './schemas';

const PATH = '/v1/crm/distribution-rules';

export const getDistributionRules = (signal?: AbortSignal, via?: LoadTransport) =>
	api.get(PATH, distributionRulesSchema, { signal, via });

/** Writes the whole set; answers as GET would, or null. */
export const setDistributionRules = (body: SetDistributionRulesBody, commandId: string) =>
	api.putResource(PATH, body, distributionRulesSchema, {
		headers: { 'X-Command-Id': commandId }
	});
