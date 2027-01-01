/**
 * The BFF's log line (`#lib/server/log.ts`): one JSON object per line on stdout, with a fixed set of keys. Nothing
 * outside the allow-list is ever written (a cookie, a token, a body, a query string), a validation error's message
 * (which can quote the offending value, an email included) is dropped, and every line names the web release.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { errorFields, log } from '#lib/server/log.ts';
import { ValidationError } from '#lib/api/api-errors.ts';

let write: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
	write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
});
afterEach(() => vi.restoreAllMocks());

const lines = () => write.mock.calls.map((c: unknown[]) => String(c[0]));
const only = () => {
	expect(lines()).toHaveLength(1);
	const line = lines()[0]!;
	expect(line.endsWith('\n')).toBe(true);
	expect(line.slice(0, -1)).not.toContain('\n');
	return JSON.parse(line) as Record<string, unknown>;
};

describe('log', () => {
	it('log writes one JSON line and drops a field outside the allow-list', () => {
		log('warn', 'upstream 5xx', {
			correlation_id: 'c-1',
			route: 'api/[...path]',
			status: 502,
			// @ts-expect-error a field outside the allow-list, passed on purpose
			path: '/api/v1/leads/123',
			body: '{"a":1}'
		});
		const line = only();
		expect(line).toMatchObject({
			level: 'warn',
			msg: 'upstream 5xx',
			correlation_id: 'c-1',
			route: 'api/[...path]',
			status: 502
		});
		expect(typeof line.time).toBe('string');
		expect(Number.isNaN(Date.parse(String(line.time)))).toBe(false);
		expect(line).not.toHaveProperty('path');
		expect(line).not.toHaveProperty('body');
	});

	it('log never writes a cookie or authorization value even if passed', () => {
		log('error', 'oops', {
			// @ts-expect-error a field outside the allow-list, passed on purpose
			cookie: 'lk_access=secret-token',
			authorization: 'Bearer secret-token',
			set_cookie: 'lk_refresh=r',
			error_message:
				'upstream said Bearer eyJhbGciOi.x.y for lk_access=abc; and __Host-lk_access=def'
		});
		const raw = lines()[0]!;
		expect(raw).not.toContain('secret-token');
		expect(raw).not.toContain('eyJhbGciOi');
		expect(raw).not.toContain('abc');
		expect(raw).not.toContain('def');
		expect(only()).not.toHaveProperty('cookie');
	});

	it('log never writes an email, in a message or a stack', () => {
		log('error', 'oops', {
			error_message: 'no person asha.rao@example.com',
			stack: 'Error: no person asha.rao@example.com\n    at x (file.ts:1:1)'
		});
		expect(lines()[0]).not.toContain('asha.rao@example.com');
	});

	it('log scrubs a query string, a bare JWT and a mobile number from every free-text field, msg included (review M5)', () => {
		const jwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJhIn0.c2lnbmF0dXJl';
		log('error', `fetch /api/v1/leads?search=Asha failed for ${jwt}`, {
			error_message: 'Failed to fetch https://app.example/api/v1/leads?search=9876543210&page=2',
			stack: `Error: x\n    at f (https://app.example/_app/x.js?v=1:2:3)\n    token ${jwt}\n    call +91 98765 43210 or 9876543210`
		});
		const raw = lines()[0]!;
		for (const leaked of ['search=', 'Asha', 'v=1', jwt, '9876543210', '98765 43210']) {
			expect(raw, leaked).not.toContain(leaked);
		}
		const line = only();
		expect(line.msg).toContain('fetch /api/v1/leads');
		expect(line.error_message).toContain('https://app.example/api/v1/leads');
		expect(String(line.stack)).toContain('at f (https://app.example/_app/x.js');
	});

	it('log redacts a share token in a public link or Go path', () => {
		const token = `${'Ab1_-'.repeat(8)}xyz`;
		log('error', `GET /d/${token} then /api/v1/shared-documents/${token} failed`);
		const line = lines()[0]!;
		expect(line).not.toContain(token);
		expect(line).toContain('/d/[redacted]');
		expect(line).toContain('/shared-documents/[redacted]');
	});

	it('log caps msg like any free text', () => {
		log('info', 'x'.repeat(5000));
		expect(String(only().msg).length).toBeLessThanOrEqual(1000);
	});

	it('log drops error_message for a validation error', () => {
		const parsed = z.object({ email: z.email() }).safeParse({ email: 'not-an-email@' });
		const zodError = parsed.error!;
		log('error', 'unhandled', errorFields(zodError));
		let line = only();
		expect(line.error_name).toBe('ZodError');
		expect(line).not.toHaveProperty('error_message');
		expect(String(line.stack ?? '')).not.toContain('not-an-email');

		write.mockClear();
		log(
			'error',
			'unhandled',
			errorFields(new ValidationError({ email: 'Invalid email x@y.z' }, 422))
		);
		line = only();
		expect(line.error_name).toBe('ValidationError');
		expect(line).not.toHaveProperty('error_message');
	});

	it('errorFields keeps the name, the message and a stack cut to 4,000 characters', () => {
		const err = new TypeError('cannot read x');
		err.stack = `TypeError: cannot read x\n${'    at f (a.ts:1:1)\n'.repeat(400)}`;
		const fields = errorFields(err);
		expect(fields.error_name).toBe('TypeError');
		expect(fields.error_message).toBe('cannot read x');
		expect(String(fields.stack).length).toBeLessThanOrEqual(4000);
		log('error', 'x', fields);
		expect(String(only().stack).length).toBeLessThanOrEqual(4000);
	});

	it('errorFields of something that is not an Error names its type only', () => {
		expect(errorFields('a string with x@y.z')).toEqual({ error_name: 'string' });
	});

	it('log carries the release', () => {
		log('info', 'started');
		expect(only().release).toBe('vitest-release');
	});
});
