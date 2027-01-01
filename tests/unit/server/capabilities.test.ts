import { describe, expect, it, vi } from 'vitest';

const goFetch = vi.hoisted(() => vi.fn());
const readGoJson = vi.hoisted(() => vi.fn());
vi.mock('#lib/server/go-fetch.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	goFetch,
	readGoJson
}));

import { loadCapabilities } from '#lib/server/capabilities.ts';
import { fake } from '../../support/fake/vitest.ts';
import { CapabilitiesDto } from '../../../src/lib/api/generated/openapi-zod.ts';
import { cookiesFrom } from '../../support/server-event-fakes.ts';

describe('loadCapabilities failures', () => {
	it('answers 504 when Go times out (first byte or body)', async () => {
		goFetch.mockRejectedValueOnce(new DOMException('Upstream timed out', 'TimeoutError'));
		await expect(loadCapabilities(cookiesFrom({}))).rejects.toMatchObject({ status: 504 });
		goFetch.mockRejectedValueOnce(
			new TypeError('terminated', { cause: { code: 'UND_ERR_BODY_TIMEOUT' } })
		);
		await expect(loadCapabilities(cookiesFrom({}))).rejects.toMatchObject({ status: 504 });
	});

	it('answers 503 when Go is unreachable', async () => {
		goFetch.mockRejectedValueOnce(new TypeError('fetch failed'));
		await expect(loadCapabilities(cookiesFrom({}))).rejects.toMatchObject({ status: 503 });
	});

	// A Go fault (5xx) says nothing about the session: bouncing to /signin would end a good session on a busy
	// moment. It is "try again", the same as an unreachable Go.
	it.each([500, 502, 503])('answers 503, not a sign-in bounce, when Go says %i', async (status) => {
		goFetch.mockResolvedValueOnce({ ok: false, status, headers: new Headers() });
		await expect(loadCapabilities(cookiesFrom({}))).rejects.toMatchObject({ status: 503 });
	});

	// Go's per-member rate limit is not a fault either: the page is the app's own 429 with Go's wait, never "Error 503".
	it("answers 429 with Go's wait, not 503 and not a sign-in bounce, when Go says 429", async () => {
		goFetch.mockResolvedValueOnce({
			ok: false,
			status: 429,
			headers: new Headers({ 'retry-after': '7' })
		});
		await expect(loadCapabilities(cookiesFrom({}))).rejects.toMatchObject({
			status: 429,
			body: { retryAfterSeconds: 7 }
		});
	});

	// An unread response body holds its connection until garbage collection: every early exit of goFetch cancels it.
	it.each([429, 500, 401, 403])('cancels the unread body when Go says %i', async (status) => {
		const cancel = vi.fn(() => Promise.resolve());
		goFetch.mockResolvedValueOnce({ ok: false, status, headers: new Headers(), body: { cancel } });
		await loadCapabilities(cookiesFrom({})).catch(() => null);
		expect(cancel).toHaveBeenCalledTimes(1);
	});

	// nothing needs the cancel's outcome: a rejection is not a reason to turn "sign in again" into "try again"
	it.each([401, 403])('a cancel that rejects does not change what Go said (%i)', async (status) => {
		const cancel = vi.fn(() => Promise.reject(new Error('stream already errored')));
		goFetch.mockResolvedValueOnce({ ok: false, status, body: { cancel } });
		await expect(loadCapabilities(cookiesFrom({}))).resolves.toBeNull();
		expect(cancel).toHaveBeenCalledTimes(1);
	});

	it.each([401, 403])('still means "no usable capabilities" when Go says %i', async (status) => {
		goFetch.mockResolvedValueOnce({ ok: false, status });
		await expect(loadCapabilities(cookiesFrom({}))).resolves.toBeNull();
	});
});

describe('loadCapabilities contract mismatch', () => {
	it('logs once (path + issue message, never the value) and answers 502, not a sign-in loop', async () => {
		const warn = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
		goFetch.mockResolvedValueOnce({ ok: true });
		readGoJson.mockResolvedValueOnce({ person_id: 'secret-person-value', permissions: 'nope' });
		const err = await loadCapabilities(cookiesFrom({})).catch((e: unknown) => e);
		expect(err).toMatchObject({ status: 502 });
		expect(JSON.stringify(err)).not.toContain('secret-person-value');
		expect(warn).toHaveBeenCalledTimes(1);
		const line = warn.mock.calls[0].map(String).join(' ');
		expect(line).toContain('permissions');
		expect(line).not.toContain('secret-person-value');
		warn.mockRestore();
	});

	it('an empty 2xx body is not a parse failure: no usable capabilities, the caller signs in', async () => {
		goFetch.mockResolvedValueOnce({ ok: true });
		readGoJson.mockResolvedValueOnce(null);
		await expect(loadCapabilities(cookiesFrom({}))).resolves.toBeNull();
	});

	it('stays quiet when Go simply answered non-2xx', async () => {
		const warn = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
		goFetch.mockResolvedValueOnce({ ok: false });
		await expect(loadCapabilities(cookiesFrom({}))).resolves.toBeNull();
		expect(warn).not.toHaveBeenCalled();
		warn.mockRestore();
	});
});

describe('loadCapabilities success', () => {
	it('returns caps (not null) when Go omits email / first_name / last_name', async () => {
		goFetch.mockResolvedValueOnce({ ok: true });
		readGoJson.mockResolvedValueOnce(fake(CapabilitiesDto));
		const caps = await loadCapabilities(cookiesFrom({}));
		expect(caps).not.toBeNull();
		expect(caps?.email).toBeUndefined();
	});
});
