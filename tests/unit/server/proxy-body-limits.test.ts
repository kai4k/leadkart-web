/**
 * The proxy and the body caps (program task X1, `#lib/server/body-limits.ts`): an upload path is checked against its
 * cap before its body is read (411 without a length, 413 file_too_large above the cap) and streams to Go without
 * buffering (so it is never replayed); every other path still takes at most 1 MiB, a chunked body included, though
 * adapter-node's own limit is now the largest upload's.
 */
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { POST } from '../../../src/routes/api/[...path]/+server.ts';
import { readOperatorScope, scopeFingerprint } from '#lib/server/scope.ts';
import { SCOPE_CONTEXT_HEADER } from '#lib/api/scope-header.ts';
import { cookiesFrom, eventFrom } from '../../support/server-event-fakes.ts';

const KiB = 1024;
const MiB = 1024 * KiB;
const seg = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
const PERSON = '00000000-0000-4000-8000-00000000a001';
const accessToken = () =>
	`${seg({ alg: 'none' })}.${seg({ sub: PERSON, tenant_id: 't-home', membership_id: 'm1', exp: 4_000_000_000 })}.sig`;

let refreshSeq = 0;
function newJar() {
	refreshSeq += 1;
	const store = new Map([
		['lk_access', accessToken()],
		['lk_refresh', `refresh-body-${refreshSeq}`],
		['lk_csrf', 'csrf-1']
	]);
	return cookiesFrom({
		get: (n: string) => store.get(n),
		set: (n: string, v: string) => void store.set(n, v),
		delete: (n: string) => void store.delete(n)
	});
}

let upstream: Mock<(url: string, init?: RequestInit) => Promise<Response>>;
beforeEach(() => {
	upstream = vi.fn((_url: string, _init?: RequestInit) =>
		Promise.resolve(Response.json({ id: 'f1' }, { status: 201 }))
	);
	vi.stubGlobal('fetch', upstream);
});
afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

/** A body of `bytes` in 64 KiB chunks; `pulled` counts what the proxy read of it. */
function streamOf(bytes: number) {
	const state = { pulled: 0 };
	let sent = 0;
	const stream = new ReadableStream<Uint8Array>({
		pull(c) {
			if (sent >= bytes) return c.close();
			const n = Math.min(64 * KiB, bytes - sent);
			sent += n;
			state.pulled += n;
			c.enqueue(new Uint8Array(n).fill(97));
		}
	});
	return { stream, state };
}

function post(path: string, body: BodyInit | null, headers: Record<string, string> = {}) {
	const cookies = newJar();
	const h = new Headers(headers);
	h.set(SCOPE_CONTEXT_HEADER, scopeFingerprint(readOperatorScope(cookies), cookies));
	h.set('x-csrf-token', 'csrf-1');
	return POST(
		eventFrom({
			request: new Request(`http://app/api/${path}`, {
				method: 'POST',
				headers: h,
				body,
				duplex: 'half'
			} as RequestInit),
			params: { path },
			cookies,
			locals: { correlationId: '9b2c6f0e-3a4d-4e5f-8a6b-7c8d9e0f1a2b' },
			getClientAddress: () => '203.0.113.9'
		})
	);
}

describe('an upload path', () => {
	it('without a Content-Length is 411 before Go is called or the body read', async () => {
		const { stream, state } = streamOf(2 * MiB);
		const res = await post('v1/files', stream, {
			'content-type': 'multipart/form-data; boundary=x'
		});
		expect(res.status).toBe(411);
		expect(upstream).not.toHaveBeenCalled();
		expect(state.pulled).toBeLessThanOrEqual(64 * KiB);
	});

	it('above its cap is 413 file_too_large with max_bytes, before Go is called', async () => {
		const { stream, state } = streamOf(2 * MiB);
		const res = await post('v1/files', stream, { 'content-length': String(2 * MiB) });
		expect(res.status).toBe(413);
		expect(await res.json()).toMatchObject({ code: 'file_too_large', max_bytes: MiB + 64 * KiB });
		expect(upstream).not.toHaveBeenCalled();
		expect(state.pulled).toBeLessThanOrEqual(64 * KiB);
	});

	it('within its cap streams to Go unbuffered (above the 1 MiB default)', async () => {
		const size = MiB + 32 * KiB;
		const { stream } = streamOf(size);
		let receivedBytes = 0;
		upstream.mockImplementationOnce(async (_url: string, init?: RequestInit) => {
			// the body Go receives is the browser's stream, not a buffer the proxy filled
			expect(init?.body).toBeInstanceOf(ReadableStream);
			expect((init as { duplex?: string }).duplex).toBe('half');
			const reader = (init!.body as ReadableStream<Uint8Array>).getReader();
			for (;;) {
				const { done, value } = await reader.read();
				if (done) break;
				receivedBytes += value.byteLength;
			}
			return Response.json({ id: 'f1' }, { status: 201 });
		});
		const res = await post('v1/files', stream, {
			'content-length': String(size),
			'content-type': 'multipart/form-data; boundary=x'
		});
		expect(res.status).toBe(201);
		expect(receivedBytes).toBe(size);
		const sent = (upstream.mock.calls[0]![1] as RequestInit).headers as Headers;
		expect(sent.get('content-type')).toBe('multipart/form-data; boundary=x');
	});

	it('is never replayed: a renewed session answers 503 upload_not_replayed, Go called once for the upload', async () => {
		const stale = new Response('{"error":"stale_token"}', {
			status: 401,
			headers: { 'www-authenticate': 'Bearer error="invalid_token"' }
		});
		upstream
			.mockResolvedValueOnce(stale)
			.mockResolvedValueOnce(Response.json({ access_token: accessToken(), refresh_token: 'r2' }));
		const res = await post('v1/files', 'x'.repeat(100), { 'content-length': '100' });
		expect(res.status).toBe(503);
		expect(await res.json()).toMatchObject({ error: 'upload_not_replayed' });
		expect(res.headers.get('x-lk-session-renewed')).toBe('1');
		const uploads = upstream.mock.calls.filter((c) => String(c[0]).endsWith('/api/v1/files'));
		expect(uploads).toHaveLength(1);
	});
});

describe('every other path keeps 1 MiB', () => {
	it('a declared body above 1 MiB is 413 body_too_large before Go is called', async () => {
		const res = await post('v1/leads', 'x'.repeat(MiB + 1), { 'content-length': String(MiB + 1) });
		expect(res.status).toBe(413);
		expect(await res.json()).toMatchObject({ code: 'body_too_large', max_bytes: MiB });
		expect(upstream).not.toHaveBeenCalled();
	});

	it('a chunked body is read capped: above 1 MiB it is 413, Go never called', async () => {
		const { stream } = streamOf(MiB + 1);
		const res = await post('v1/leads', stream);
		expect(res.status).toBe(413);
		expect(upstream).not.toHaveBeenCalled();
	});

	it('within 1 MiB the body is buffered once, as before (a refresh can replay it)', async () => {
		const res = await post('v1/leads', '{"name":"Asha"}', { 'content-type': 'application/json' });
		expect(res.status).toBe(201);
		const body = (upstream.mock.calls[0]![1] as RequestInit).body;
		expect(body).toBeInstanceOf(ArrayBuffer);
		expect(new TextDecoder().decode(body as ArrayBuffer)).toBe('{"name":"Asha"}');
	});
});

describe('an upload is checked before its body and counted while it streams', () => {
	it('without the CSRF token is 403 before the length check or Go (an oversized one too)', async () => {
		const cookies = newJar();
		const h = new Headers({ 'content-length': String(30 * MiB) });
		h.set(SCOPE_CONTEXT_HEADER, scopeFingerprint(readOperatorScope(cookies), cookies));
		const res = await POST(
			eventFrom({
				request: new Request('http://app/api/v1/files', { method: 'POST', headers: h, body: 'x' }),
				params: { path: 'v1/files' },
				cookies,
				locals: {},
				getClientAddress: () => '203.0.113.9'
			})
		);
		expect(res.status).toBe(403);
		expect(await res.json()).toMatchObject({ error: 'csrf_mismatch' });
		expect(upstream).not.toHaveBeenCalled();
	});

	it('goes to Go with its verified Content-Length (not chunked), so Go can refuse it up front', async () => {
		await post('v1/files', 'x'.repeat(300), { 'content-length': '300' });
		const sent = (upstream.mock.calls[0]![1] as RequestInit).headers as Headers;
		expect(sent.get('content-length')).toBe('300');
	});

	it('a body longer than its declared length is cut there: 400 body_length_mismatch, Go never gets the rest', async () => {
		let receivedBytes = 0;
		upstream.mockImplementationOnce(async (_url: string, init?: RequestInit) => {
			const reader = (init!.body as ReadableStream<Uint8Array>).getReader();
			try {
				for (;;) {
					const { done, value } = await reader.read();
					if (done) break;
					receivedBytes += value.byteLength;
				}
			} catch (cause) {
				throw new TypeError('fetch failed', { cause });
			}
			return Response.json({ id: 'f1' }, { status: 201 });
		});
		const { stream } = streamOf(256 * KiB);
		const res = await post('v1/files', stream, { 'content-length': String(100 * KiB) });
		expect(res.status).toBe(400);
		expect(await res.json()).toMatchObject({ error: 'body_length_mismatch' });
		expect(receivedBytes).toBeLessThanOrEqual(100 * KiB);
	});
});

describe('an upload is timed by its transfer, not by one budget (review I1)', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	/** `chunks` chunks of 1 KiB, one every `everyMs`, then none: a phone on a slow link. */
	function slowBody(chunks: number, everyMs: number) {
		let sent = 0;
		return new ReadableStream<Uint8Array>({
			async pull(c) {
				if (sent >= chunks) return c.close();
				await new Promise((r) => setTimeout(r, everyMs));
				sent += 1;
				c.enqueue(new Uint8Array(KiB).fill(97));
			}
		});
	}

	/** Go: reads the whole body, then answers `answerMs` later; an abort of the call rejects, as undici does. */
	function goAnswersAfter(answerMs: number) {
		upstream.mockImplementationOnce((_url: string, init?: RequestInit) => {
			const signal = init!.signal!;
			return new Promise<Response>((resolve, reject) => {
				const abort = () => reject(signal.reason);
				if (signal.aborted) return abort();
				signal.addEventListener('abort', abort, { once: true });
				void (async () => {
					try {
						const reader = (init!.body as ReadableStream<Uint8Array>).getReader();
						for (;;) if ((await reader.read()).done) break;
					} catch {
						return;
					}
					setTimeout(() => resolve(Response.json({ id: 'f1' }, { status: 201 })), answerMs);
				})();
			});
		});
	}

	it('a slow body is never cut while bytes keep coming (5 KiB over 100 s), then Go answers', async () => {
		goAnswersAfter(1_000);
		const pending = post('v1/files', slowBody(5, 20_000), { 'content-length': String(5 * KiB) });
		await vi.advanceTimersByTimeAsync(102_000);
		const res = await pending;
		expect(res.status).toBe(201);
	});

	it('30 s with no byte while sending ends the call: 408 upload_stalled, Go aborted', async () => {
		goAnswersAfter(1_000);
		const pending = post('v1/files', slowBody(2, 31_000), { 'content-length': String(2 * KiB) });
		await vi.advanceTimersByTimeAsync(31_000);
		const res = await pending;
		expect(res.status).toBe(408);
		expect(await res.json()).toMatchObject({ error: 'upload_stalled' });
		expect((upstream.mock.calls[0]![1] as RequestInit).signal!.aborted).toBe(true);
	});

	it('after the last byte, Go has its path time to first byte: 10 s for a document', async () => {
		goAnswersAfter(11_000);
		const pending = post('v1/files', slowBody(1, 25_000), { 'content-length': String(KiB) });
		await vi.advanceTimersByTimeAsync(25_000 + 10_001);
		const res = await pending;
		expect(res.status).toBe(504);
	});

	it('after the last byte, a MARG conversion has 60 s', async () => {
		goAnswersAfter(59_000);
		const ok = post('v1/imports/marg-conversions', slowBody(1, 25_000), {
			'content-length': String(KiB)
		});
		await vi.advanceTimersByTimeAsync(25_000 + 59_001);
		expect((await ok).status).toBe(201);

		goAnswersAfter(61_000);
		const late = post('v1/imports/marg-conversions', slowBody(1, 1_000), {
			'content-length': String(KiB)
		});
		await vi.advanceTimersByTimeAsync(1_000 + 60_001);
		expect((await late).status).toBe(504);
	});
});
