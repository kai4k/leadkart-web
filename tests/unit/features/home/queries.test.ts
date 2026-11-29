/**
 * The Home summary keeps itself live every minute, but only while asking again may change the answer: a refusal
 * (403) or another answer about the access is final, so it is not re-polled every 60 s.
 */
import { describe, expect, it } from 'vitest';
import { AuthError, NetworkError, ServerError } from '#lib/api/errors.ts';
import { homeRefetchInterval } from '#lib/features/home/queries.ts';

const at = (error: unknown) => ({ state: { error } });

describe('homeRefetchInterval', () => {
	it('polls every minute while the summary answers', () => {
		expect(homeRefetchInterval(at(null))).toBe(60_000);
	});
	it('keeps polling after a failure that may pass (network, 5xx)', () => {
		expect(homeRefetchInterval(at(new NetworkError(new TypeError('fetch failed'))))).toBe(60_000);
		expect(homeRefetchInterval(at(new ServerError(503, null)))).toBe(60_000);
	});
	it('stops polling once Go refuses the summary (403)', () => {
		expect(homeRefetchInterval(at(new AuthError(403)))).toBe(false);
	});
});
