/**
 * The one table of request body caps (`#lib/server/body-limits.ts`, program task X1): an upload path takes a body up
 * to its cap and only with a length; every other path keeps the 1 MiB it had, though adapter-node's own limit is now
 * the largest upload's.
 */
import { eventFrom } from '../../support/server-event-fakes.ts';
import type { RequestEvent } from '@sveltejs/kit';
import { describe, expect, it } from 'vitest';
import {
	bodyLimitHandle,
	bodySizeRefusal,
	DEFAULT_BODY_LIMIT,
	LARGEST_BODY_LIMIT,
	readBodyCapped,
	UPLOAD_LIMITS,
	uploadBodyLimit
} from '#lib/server/body-limits.ts';

const KiB = 1024;
const MiB = 1024 * KiB;
const len = (n: number) => new Headers({ 'content-length': String(n) });

describe('the table', () => {
	it('names the three upload paths with their caps, every other path 1 MiB', () => {
		expect(UPLOAD_LIMITS.map((l) => [l.method, l.path, l.maxBytes, l.ttfbMs])).toEqual([
			['POST', 'v1/files', MiB + 64 * KiB, 10_000],
			['POST', 'v1/files/employee-documents', 5 * MiB + 64 * KiB, 10_000],
			// Go plan 8 / web plan 6: POST /v1/imports/marg-conversions, streamed
			['POST', 'v1/imports/marg-conversions', 24 * MiB, 60_000]
		]);
		for (const l of UPLOAD_LIMITS) expect(l.why.length, l.path).toBeGreaterThan(20);
		expect(DEFAULT_BODY_LIMIT).toBe(MiB);
		expect(LARGEST_BODY_LIMIT).toBe(24 * MiB);
	});

	it('matches a path exactly, by method', () => {
		expect(uploadBodyLimit('POST', 'v1/files')).toBe(MiB + 64 * KiB);
		expect(uploadBodyLimit('POST', 'v1/files/employee-documents')).toBe(5 * MiB + 64 * KiB);
		expect(uploadBodyLimit('PUT', 'v1/files')).toBeUndefined();
		expect(uploadBodyLimit('POST', 'v1/files/other')).toBeUndefined();
		expect(uploadBodyLimit('POST', 'v1/files/')).toBeUndefined();
		expect(uploadBodyLimit('POST', 'v1/leads')).toBeUndefined();
	});
});

describe('bodySizeRefusal (the proxy, before it reads a body)', () => {
	it('an upload without a Content-Length is 411', async () => {
		const res = bodySizeRefusal('POST', 'v1/files', new Headers());
		expect(res?.status).toBe(411);
		expect(await res?.json()).toMatchObject({ code: 'length_required', status: 411 });
		expect(
			bodySizeRefusal('POST', 'v1/files', new Headers({ 'content-length': 'x' }))?.status
		).toBe(411);
	});

	it('an upload above its cap is 413 file_too_large with max_bytes', async () => {
		const res = bodySizeRefusal('POST', 'v1/files', len(MiB + 64 * KiB + 1));
		expect(res?.status).toBe(413);
		expect(res?.headers.get('cache-control')).toBe('no-store');
		expect(await res?.json()).toMatchObject({
			type: 'about:blank',
			status: 413,
			code: 'file_too_large',
			error: 'file_too_large',
			max_bytes: MiB + 64 * KiB
		});
	});

	it('an upload within its cap passes, above the 1 MiB default too', () => {
		expect(bodySizeRefusal('POST', 'v1/files', len(MiB + 64 * KiB))).toBeNull();
		expect(bodySizeRefusal('POST', 'v1/files/employee-documents', len(5 * MiB))).toBeNull();
		expect(bodySizeRefusal('POST', 'v1/imports/marg-conversions', len(24 * MiB))).toBeNull();
		expect(uploadBodyLimit('POST', 'v1/imports/marg/convert')).toBeUndefined();
	});

	it('an uncapped path still refuses a declared body above 1 MiB', async () => {
		const res = bodySizeRefusal('POST', 'v1/leads', len(MiB + 1));
		expect(res?.status).toBe(413);
		expect(await res?.json()).toMatchObject({ code: 'body_too_large', max_bytes: MiB });
		expect(bodySizeRefusal('PATCH', 'v1/leads/1', len(2 * MiB))?.status).toBe(413);
		expect(bodySizeRefusal('POST', 'v1/leads', len(MiB))).toBeNull();
		// no length: read capped instead (readBodyCapped)
		expect(bodySizeRefusal('POST', 'v1/leads', new Headers())).toBeNull();
	});

	it('a read is never refused', () => {
		expect(bodySizeRefusal('GET', 'v1/files', new Headers())).toBeNull();
	});
});

describe('readBodyCapped', () => {
	const chunked = (bytes: number) =>
		new Request('http://app/x', {
			method: 'POST',
			body: new ReadableStream({
				start(c) {
					for (let sent = 0; sent < bytes; sent += 64 * KiB)
						c.enqueue(new Uint8Array(Math.min(64 * KiB, bytes - sent)));
					c.close();
				}
			}),
			duplex: 'half'
		} as RequestInit);

	it('reads a body within the limit', async () => {
		expect((await readBodyCapped(chunked(MiB), MiB))?.byteLength).toBe(MiB);
		expect(
			(await readBodyCapped(new Request('http://app/x', { method: 'POST' }), MiB))?.byteLength
		).toBe(0);
	});

	it('stops at the first byte over the limit', async () => {
		expect(await readBodyCapped(chunked(MiB + 1), MiB)).toBeNull();
	});
});

describe('bodyLimitHandle (every route the proxy does not hold)', () => {
	const run = (pathname: string, init: RequestInit) => {
		let resolved = 0;
		const request = new Request(`http://app${pathname}`, init);
		// the route Kit matched: the proxy is the one catch-all route
		const id = pathname.startsWith('/api/v1/') ? '/api/[...path]' : pathname;
		const route = { id: id as RequestEvent['route']['id'] };
		const out = bodyLimitHandle({
			event: eventFrom({ request, url: new URL(request.url), route }),
			resolve: () => {
				resolved += 1;
				return Promise.resolve(new Response('ok'));
			}
		}) as Response;
		return { out, resolved: () => resolved };
	};

	it('a form post above 1 MiB is 413 before any route runs', () => {
		const r = run('/settings/account/profile', {
			method: 'POST',
			headers: { 'content-length': String(MiB + 1) }
		});
		expect(r.out.status).toBe(413);
		expect(r.resolved()).toBe(0);
	});

	it('a body without a length is 411 there', () => {
		const r = run('/api/client-errors', {
			method: 'POST',
			headers: { 'transfer-encoding': 'chunked' }
		});
		expect(r.out.status).toBe(411);
		expect(r.resolved()).toBe(0);
	});

	it('only the proxy route itself is exempt: another rest route named path is held to 1 MiB', () => {
		const request = new Request('http://app/files/a/b', {
			method: 'POST',
			headers: { 'content-length': String(2 * MiB) }
		});
		const out = bodyLimitHandle({
			event: eventFrom({
				request,
				url: new URL(request.url),
				// @ts-expect-error a rest route that does not exist: only the proxy one is exempt
				route: { id: '/(dev)/files/[...path]' }
			}),
			resolve: () => Promise.resolve(new Response('ok'))
		}) as Response;
		expect(out.status).toBe(413);
	});

	it('within 1 MiB, a read, or a proxied path passes', () => {
		expect(
			run('/signin', { method: 'POST', headers: { 'content-length': '200' } }).resolved()
		).toBe(1);
		expect(run('/home', { method: 'GET' }).resolved()).toBe(1);
		expect(
			run('/api/v1/files', {
				method: 'POST',
				headers: { 'content-length': String(3 * MiB) }
			}).resolved()
		).toBe(1);
	});
});
