/**
 * What a form action says when Go refuses: i18n keys of the status class (never Go's text), a 429 always the
 * rate-limit line, Go's per-field messages on the fields, a known code its own line, and an outage the kept form.
 */
import { describe, expect, it, vi } from 'vitest';

vi.mock('#lib/server/capabilities.ts', () => ({ loadCapabilities: vi.fn() }));
vi.mock('#lib/server/scope.ts', () => ({
	readOperatorScope: vi.fn(),
	scopeFingerprint: vi.fn()
}));

import {
	UPSTREAM_UNAVAILABLE_KEY,
	failFromGo,
	failFromStatus,
	failOutage,
	goFailureKey
} from '#lib/server/form-action.ts';

const goError = (status: number, body: unknown) =>
	new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });

describe('goFailureKey', () => {
	it('names the status class', () => {
		expect(goFailureKey(403)).toBe('auth.errors.forbidden');
		expect(goFailureKey(404)).toBe('auth.errors.notFound');
		expect(goFailureKey(409)).toBe('auth.errors.conflict');
		expect(goFailureKey(500)).toBe('auth.errors.unexpected');
	});

	it('a rate limit is the rate-limit line whatever the code says', () => {
		expect(goFailureKey(429)).toBe('auth.errors.rateLimited');
		expect(goFailureKey(429, 'permission_required')).toBe('auth.errors.rateLimited');
	});

	it('a code the table knows has its own line, ahead of the status class', () => {
		expect(goFailureKey(403, 'permission_required')).toBe('errors.code.permission_required');
		expect(goFailureKey(403, 'a_code_nobody_knows')).toBe('auth.errors.forbidden');
	});
});

describe('failOutage', () => {
	it('keeps the form with the outage banner and the typed values', () => {
		const r = failOutage({ status: 503, key: UPSTREAM_UNAVAILABLE_KEY }, { name: 'Asha' });
		expect(r).toMatchObject({
			status: 503,
			data: { values: { name: 'Asha' }, formErrorKey: UPSTREAM_UNAVAILABLE_KEY }
		});
	});
});

describe('failFromStatus', () => {
	it("is the status class's banner with the values, and carries extra facts", () => {
		const r = failFromStatus(
			new Response(null, { status: 429 }),
			{ q: 'x' },
			{ retryAfterSeconds: 4 }
		);
		expect(r).toMatchObject({
			status: 429,
			data: { values: { q: 'x' }, formErrorKey: 'auth.errors.rateLimited', retryAfterSeconds: 4 }
		});
	});

	it('a success status here is a contract break: a 502, never a pass', () => {
		expect(failFromStatus(new Response(null, { status: 200 }))).toMatchObject({ status: 502 });
	});
});

describe('failFromGo', () => {
	const values = { email: 'a@b.co' };

	it("puts Go's per-field messages on the fields and no banner", async () => {
		const r = await failFromGo(
			goError(422, { error: 'validation', errors: { email: ['Enter a valid email'] } }),
			values
		);
		expect(r).toMatchObject({
			status: 422,
			data: { values, fieldMessages: { email: 'Enter a valid email' }, formErrorKey: null }
		});
	});

	it('a code the table knows says what to fix', async () => {
		const r = await failFromGo(goError(409, { error: 'overrides_changed' }), values);
		expect(r).toMatchObject({
			status: 409,
			data: { formErrorKey: 'errors.code.overrides_changed', fieldMessages: {} }
		});
	});

	it('a bare 400 or 422 is "check the values"', async () => {
		for (const status of [400, 422]) {
			expect(await failFromGo(goError(status, {}), values)).toMatchObject({
				status,
				data: { formErrorKey: 'auth.errors.validation' }
			});
		}
	});

	it('anything else is its status class, even when the body is not JSON', async () => {
		expect(await failFromGo(goError(500, '<html>oops</html>'), values)).toMatchObject({
			status: 500,
			data: { values, formErrorKey: 'auth.errors.unexpected' }
		});
		expect(await failFromGo(goError(429, { error: 'rate_limited' }), values)).toMatchObject({
			status: 429,
			data: { formErrorKey: 'auth.errors.rateLimited' }
		});
	});
});
