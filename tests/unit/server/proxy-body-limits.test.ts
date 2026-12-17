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
	return {
		get: (n: string) => store.get(n),
		set: (n: string, v: string) => void store.set(n, v),
		delete: (n: string) => void store.delete(n)
	} as never;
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
	return POST({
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
	} as never);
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
