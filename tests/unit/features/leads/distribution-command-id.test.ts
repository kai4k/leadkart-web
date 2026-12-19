/**
 * The rules' command id follows the latest save only: Go replays a stored answer for 24 h without applying it, so
 * going back to a set saved before another one must be a new command.
 */
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '#lib/api/errors.ts';

const gw = vi.hoisted(() => ({ setDistributionRules: vi.fn() }));
vi.mock('#lib/features/leads/distribution/api.ts', () => gw);
vi.mock('#lib/features/leads/distribution/api', () => gw);
vi.mock('#lib/api/mutations.ts', () => ({ createResourceMutation: (o: unknown) => o }));

import { setDistributionRulesMutation } from '#lib/features/leads/distribution/mutations.ts';
import type { SetDistributionRulesBody } from '#lib/features/leads/distribution/schemas.ts';

const body = (reason: string) => ({ reason }) as unknown as SetDistributionRulesBody;

describe('the command id of a rules save', () => {
	it('stays for a resend of the same save, and is new after another save', async () => {
		const { fn } = setDistributionRulesMutation() as unknown as {
			fn: (b: SetDistributionRulesBody) => Promise<unknown>;
		};
		const sent = () => gw.setDistributionRules.mock.calls.map((c) => c[1] as string);
		gw.setDistributionRules.mockRejectedValueOnce(new ApiError(504));
		gw.setDistributionRules.mockRejectedValueOnce(new ApiError(504));
		await expect(fn(body('A'))).rejects.toBeInstanceOf(ApiError);
		await expect(fn(body('A'))).rejects.toBeInstanceOf(ApiError);
		expect(sent()[1]).toBe(sent()[0]);

		gw.setDistributionRules.mockResolvedValue(null);
		await fn(body('B'));
		await fn(body('A'));
		expect(sent()[3]).not.toBe(sent()[0]);
	});
});
