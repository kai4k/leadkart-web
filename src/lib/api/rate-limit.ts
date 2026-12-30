import type { RateLimitError } from './api-errors.ts';

/** A refused read waits the server's `Retry-After`, never longer than this (the person is looking at a spinner). */
export const RATE_LIMIT_RETRY_CAP_SECONDS = 10;
/** Reads refused together are re-fired this far apart (under Go's 10 requests a second per member), not all at once. */
export const RATE_LIMIT_RETRY_SPACING_MS = 150;

/** How long a refused read waits before its one retry: the `Retry-After` (1 s when the server sent none), capped. */
export function rateLimitWaitMs(err: RateLimitError): number {
	return Math.min(err.retryAfterSeconds ?? 1, RATE_LIMIT_RETRY_CAP_SECONDS) * 1000;
}
