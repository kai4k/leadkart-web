/** Stopping a solve ends its workers, also one that never answers the library's abort message (ADR 0093). */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { solveInWorkers } from '#lib/features/auth/captcha-solver.ts';
import type { CaptchaChallengeDto } from '#lib/features/auth/types.ts';

// the library with a hung worker: it makes its workers and never settles
vi.mock('altcha-lib', () => ({
	solveChallengeWorkers: async (options: { createWorker: () => unknown }) => {
		options.createWorker();
		options.createWorker();
		return new Promise(() => {});
	}
}));

const terminate = vi.fn();
const challenge = {} as CaptchaChallengeDto;

describe('solveInWorkers', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
		terminate.mockClear();
	});

	it('terminates every worker and answers null when aborted', async () => {
		vi.stubGlobal(
			'Worker',
			class {
				terminate = terminate;
			}
		);
		const controller = new AbortController();
		const solved = solveInWorkers(challenge, controller);
		controller.abort();
		await expect(solved).resolves.toBeNull();
		expect(terminate).toHaveBeenCalledTimes(2);
	});
});
