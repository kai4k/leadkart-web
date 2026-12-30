/** How long a refused read waits before its one retry: Go's `Retry-After`, 1 s when it sent none, never over the cap. */
import { describe, expect, it } from 'vitest';
import { RateLimitError } from '#lib/api/api-errors.ts';
import { RATE_LIMIT_RETRY_CAP_SECONDS, rateLimitWaitMs } from '#lib/api/rate-limit.ts';

describe('rateLimitWaitMs', () => {
	it("waits the server's seconds, in milliseconds", () => {
		expect(rateLimitWaitMs(new RateLimitError(3))).toBe(3000);
	});

	it('waits one second when the server named no wait', () => {
		expect(rateLimitWaitMs(new RateLimitError())).toBe(1000);
	});

	it('never waits longer than the cap, however long the server asked', () => {
		expect(rateLimitWaitMs(new RateLimitError(120))).toBe(RATE_LIMIT_RETRY_CAP_SECONDS * 1000);
		expect(rateLimitWaitMs(new RateLimitError(RATE_LIMIT_RETRY_CAP_SECONDS))).toBe(10_000);
	});
});
