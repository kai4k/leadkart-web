/**
 * The proxy bounds Go's response body after the headers arrive with an IDLE clock (the same one an upload has):
 * no byte for 30 s aborts the stream (the browser sees a stream error, one log line with the correlation id), but a
 * body that keeps sending, however long in total (an export), is never cut.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from '../../../src/routes/api/[...path]/+server.ts';
import { readOperatorScope, scopeFingerprint } from '#lib/server/scope.ts';
import { SCOPE_CONTEXT_HEADER } from '#lib/api/scope-header.ts';
import { cookiesFrom, eventFrom } from '../../support/server-event-fakes.ts';

const seg = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
const accessToken = () =>
	`${seg({ alg: 'none' })}.${seg({ sub: '00000000-0000-4000-8000-00000000a001', tenant_id: 't-home', membership_id: 'm1', exp: 4_000_000_000 })}.sig`;
const CORRELATION = '9b2c6f0e-3a4d-4e5f-8a6b-7c8d9e0f1a2b';

function get(path: string) {
	const store = new Map([
		['lk_access', accessToken()],
		['lk_refresh', 'refresh-idle'],
		['lk_csrf', 'csrf-1']
	]);
	const cookies = cookiesFrom({
		get: (n: string) => store.get(n),
		set: (n: string, v: string) => void store.set(n, v),
		delete: (n: string) => void store.delete(n)
	});
	const headers = new Headers({
		[SCOPE_CONTEXT_HEADER]: scopeFingerprint(readOperatorScope(cookies), cookies)
	});
	return GET(
		eventFrom({
			request: new Request(`http://app/api/${path}?secret=1`, { headers }),
			params: { path },
			cookies,
			locals: { correlationId: CORRELATION },
			getClientAddress: () => '203.0.113.9'
		})
	);
}

/** Go answers 200 at once; its body is `chunks` chunks, one every `everyMs` (Infinity: sends headers, then stalls). */
function goStreams(chunks: number, everyMs: number) {
	vi.stubGlobal(
		'fetch',
		vi.fn(() => {
			let sent = 0;
			return Promise.resolve(
				new Response(
					new ReadableStream<Uint8Array>({
						async pull(c) {
							if (sent >= chunks) return c.close();
							if (everyMs === Infinity && sent >= 1) return new Promise(() => {});
							await new Promise((r) => setTimeout(r, everyMs === Infinity ? 0 : everyMs));
							sent += 1;
							c.enqueue(new Uint8Array(16).fill(97));
						}
					}),
					{ status: 200, headers: { 'content-type': 'text/csv' } }
				)
			);
		})
	);
}

/** Reads to the end; resolves the bytes, or the error the stream ended with. */
async function drain(res: Response): Promise<{ bytes: number } | { error: unknown }> {
	const reader = res.body!.getReader();
	let bytes = 0;
	try {
		for (;;) {
			const { done, value } = await reader.read();
			if (done) return { bytes };
			bytes += value.byteLength;
		}
	} catch (error) {
		return { error };
	}
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe('Go response body idle clock', () => {
	it('a body that stalls after the headers is aborted after 30 s with no byte, and logged with the correlation id', async () => {
		const out = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
		goStreams(5, Infinity);
		const res = await get('v1/exports/leads');
		expect(res.status).toBe(200);
		const done = drain(res);
		await vi.advanceTimersByTimeAsync(29_000);
		expect(out).not.toHaveBeenCalled();
		await vi.advanceTimersByTimeAsync(2_000);
		const result = await done;
		expect(result).toHaveProperty('error');
		const logged = out.mock.calls.map((c) => String(c[0])).join('');
		expect(logged).toContain(CORRELATION);
		expect(logged).not.toContain('exports');
		expect(logged).not.toContain('secret');
	});

	it('a body that keeps sending small chunks is never cut, however long in total (90 s of 10 s gaps)', async () => {
		goStreams(9, 10_000);
		const res = await get('v1/exports/leads');
		const done = drain(res);
		await vi.advanceTimersByTimeAsync(95_000);
		expect(await done).toEqual({ bytes: 9 * 16 });
	});
});
