import type { Cookies } from '@sveltejs/kit';
import { createHash, createHmac } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { config } from '#lib/server/config.ts';
import {
	getOperatorScope,
	readOperatorScope,
	SCOPE_COOKIE_MAX_AGE_SECONDS,
	SCOPE_TTL_SECONDS,
	scopeFingerprint,
	setOperatorScope
} from '#lib/server/scope.ts';
import { cookiesFrom } from '../../support/server-event-fakes.ts';

const PERSON = 'person-aaaa';
const OTHER_PERSON = 'person-bbbb';

/** An access token whose `sub` is `person` (the claims the scope cookie is bound to), in `tenant`. */
function accessFor(person: string | null, tenant = 't1'): string | undefined {
	if (person === null) return undefined;
	const seg = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
	return `${seg({ alg: 'none' })}.${seg({ sub: person, tenant_id: tenant, membership_id: 'm1', exp: 4_000_000_000 })}.sig`;
}

function signed(
	payload: unknown,
	secret: string = config.SCOPE_COOKIE_SECRET,
	label = 'scope-cookie:'
): string {
	const p = Buffer.from(JSON.stringify(payload)).toString('base64url');
	return `${p}.${createHmac('sha256', secret).update(`${label}${p}`).digest('base64url')}`;
}

/** A cookie jar with the scope cookie (`initial`) and the caller's access cookie (`person` in `tenant`). */
function jar(initial?: string, person: string | null = PERSON, tenant?: string) {
	const store = new Map<string, string>();
	if (initial !== undefined) store.set('lk_op_tenant', initial);
	const access = accessFor(person, tenant);
	if (access) store.set('lk_access', access);
	return {
		get value() {
			return store.get('lk_op_tenant');
		},
		api: cookiesFrom({
			get: (n: string) => store.get(n),
			set: (n: string, v: string) => void store.set(n, v),
			delete: (n: string) => void store.delete(n)
		})
	};
}
const scope = {
	id: '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
	slug: 'acme',
	display_name: 'Acme Pharma'
};
/** The reason the operator gave for entering (ADR 0076 P3): signed into the cookie with the scope. */
const REASON = 'Customer support request: ticket 4412';
const valid = (s: typeof scope) => ({ state: 'valid' as const, scope: s, reason: REASON });

describe('operator scope cookie', () => {
	it('outlives the signed expiry so an expired scope is read as invalid, not none', () => {
		expect(SCOPE_COOKIE_MAX_AGE_SECONDS).toBeGreaterThan(SCOPE_TTL_SECONDS);
		let options: Parameters<Cookies['set']>[2];
		setOperatorScope(
			cookiesFrom({
				get: (n: string) => (n === 'lk_access' ? accessFor(PERSON) : undefined),
				set: (_n: string, _v: string, o: Parameters<Cookies['set']>[2]) => {
					options = o;
				}
			}),
			scope,
			REASON
		);
		expect(options?.maxAge).toBe(SCOPE_COOKIE_MAX_AGE_SECONDS);
	});

	it('is httpOnly, SameSite=Strict, path / and Secure exactly when in production (unchanged by the reason)', () => {
		let options: Parameters<Cookies['set']>[2];
		setOperatorScope(
			cookiesFrom({
				get: (n: string) => (n === 'lk_access' ? accessFor(PERSON) : undefined),
				set: (_n: string, _v: string, o: Parameters<Cookies['set']>[2]) => {
					options = o;
				}
			}),
			scope,
			REASON
		);
		expect(options).toEqual({
			path: '/',
			httpOnly: true,
			secure: false, // NODE_ENV=test; isProd() is true only in production
			sameSite: 'strict',
			maxAge: SCOPE_COOKIE_MAX_AGE_SECONDS
		});
	});

	it('round-trips a signed value', () => {
		const j = jar();
		setOperatorScope(j.api, scope, REASON);
		expect(getOperatorScope(j.api)).toEqual(scope);
	});

	it('rejects a hand-written unsigned JSON cookie', () => {
		expect(getOperatorScope(jar(JSON.stringify(scope)).api)).toBeNull();
	});

	it('rejects a payload changed after signing', () => {
		const j = jar();
		setOperatorScope(j.api, scope, REASON);
		const [, sig] = j.value!.split('.');
		const forged = Buffer.from(
			JSON.stringify({
				...scope,
				id: '11111111-1111-4111-8111-111111111111',
				pid: PERSON,
				reason: REASON
			})
		).toString('base64url');
		expect(getOperatorScope(jar(`${forged}.${sig}`).api)).toBeNull();
	});

	it('refuses to sign a non-UUID id (path-injection guard)', () => {
		expect(() => setOperatorScope(jar().api, { ...scope, id: '../../admin' }, REASON)).toThrow();
	});

	describe('readOperatorScope states', () => {
		afterEach(() => vi.useRealTimers());

		it('none when the cookie is absent', () => {
			expect(readOperatorScope(jar().api)).toEqual({ state: 'none' });
			expect(getOperatorScope(jar().api)).toBeNull();
		});

		it('valid round-trip strips exp and pid, and carries the reason beside the scope', () => {
			const j = jar();
			setOperatorScope(j.api, scope, REASON);
			expect(readOperatorScope(j.api)).toEqual({ state: 'valid', scope, reason: REASON });
		});

		it('invalid after the signed expiry passes', () => {
			vi.useFakeTimers();
			vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
			const j = jar();
			setOperatorScope(j.api, scope, REASON);
			vi.setSystemTime(new Date('2026-01-01T07:59:00Z'));
			expect(readOperatorScope(j.api).state).toBe('valid');
			vi.setSystemTime(new Date('2026-01-01T08:00:01Z'));
			expect(readOperatorScope(j.api)).toEqual({ state: 'invalid' });
			expect(getOperatorScope(j.api)).toBeNull();
		});

		it('invalid for a signature made with the wrong secret', () => {
			const exp = Math.floor(Date.now() / 1000) + 60;
			expect(
				readOperatorScope(
					jar(signed({ ...scope, pid: PERSON, exp, reason: REASON }, 'other-secret')).api
				)
			).toEqual({
				state: 'invalid'
			});
		});

		it.each(['abc', 'abc.', '.sig'])('invalid for malformed value %s', (raw) => {
			expect(readOperatorScope(jar(raw).api)).toEqual({ state: 'invalid' });
		});

		it('invalid for a validly signed payload with a non-UUID id', () => {
			const exp = Math.floor(Date.now() / 1000) + 60;
			expect(
				readOperatorScope(
					jar(signed({ ...scope, id: '../../admin', pid: PERSON, exp, reason: REASON })).api
				)
			).toEqual({
				state: 'invalid'
			});
		});

		it('invalid for a validly signed payload without exp', () => {
			expect(readOperatorScope(jar(signed({ ...scope, pid: PERSON, reason: REASON })).api)).toEqual(
				{
					state: 'invalid'
				}
			);
		});
	});

	describe('the reason (ADR 0076 P3): signed with the scope, sent as X-Tenant-Scope-Reason', () => {
		const exp = () => Math.floor(Date.now() / 1000) + 60;

		it('is stored trimmed', () => {
			const j = jar();
			setOperatorScope(j.api, scope, `  ${REASON}\n`);
			expect(readOperatorScope(j.api)).toEqual(valid(scope));
		});

		it.each([
			['no reason', undefined],
			['a blank reason', '   '],
			['a reason over 500 characters', 'x'.repeat(501)],
			[
				'a line break (header splitting)',
				'ok\r\nX-Tenant-Id: 11111111-1111-4111-8111-111111111111'
			],
			['a control character', 'ticket\u00004412'],
			['a non-ASCII character (not a header byte)', 'ticket für Acme']
		])('refuses to sign %s', (_name, reason) => {
			const j = jar();
			// @ts-expect-error one case leaves the reason out on purpose
			expect(() => setOperatorScope(j.api, scope, reason)).toThrow();
			expect(j.value).toBeUndefined(); // nothing was written
		});

		it('a signed, unexpired cookie without a reason (written before ADR 0076) fails closed', () => {
			expect(readOperatorScope(jar(signed({ ...scope, pid: PERSON, exp: exp() })).api)).toEqual({
				state: 'invalid'
			});
		});

		it.each([
			['blank', '  '],
			[
				'padded (never trimmed on the way out: only a normalised value was ever signed)',
				` ${REASON}`
			],
			['over 500 characters', 'x'.repeat(501)],
			['a line break', 'a\nb'],
			['a non-string', 42]
		])('a validly signed cookie whose reason is %s is invalid, never sent', (_name, reason) => {
			expect(
				readOperatorScope(jar(signed({ ...scope, pid: PERSON, exp: exp(), reason })).api)
			).toEqual({ state: 'invalid' });
		});

		it('is covered by the signature: a changed reason does not verify', () => {
			const j = jar();
			setOperatorScope(j.api, scope, REASON);
			const [payload, sig] = j.value!.split('.');
			const decoded = JSON.parse(Buffer.from(payload!, 'base64url').toString('utf8')) as object;
			const forged = Buffer.from(JSON.stringify({ ...decoded, reason: 'nothing to see' })).toString(
				'base64url'
			);
			expect(readOperatorScope(jar(`${forged}.${sig}`).api)).toEqual({ state: 'invalid' });
		});

		describe("the caller's own company: no reason (Go asks only for another company)", () => {
			/** The caller signed in to `scope` itself: their access token's tenant is the scope's tenant. */
			const own = (initial?: string, tenant = scope.id) => jar(initial, PERSON, tenant);

			it('is signed with no reason and read back with reason null', () => {
				const j = own();
				setOperatorScope(j.api, scope, null);
				expect(readOperatorScope(j.api)).toEqual({ state: 'valid', scope, reason: null });
				expect(getOperatorScope(j.api)).toEqual(scope);
			});

			it('matches the token tenant like Go (canonical UUID, any case)', () => {
				const j = own(undefined, scope.id.toUpperCase());
				setOperatorScope(j.api, scope, null);
				expect(readOperatorScope(j.api)).toEqual({ state: 'valid', scope, reason: null });
			});

			it('refuses to sign no reason for a company that is not the caller’s own: nothing is written', () => {
				const j = jar(); // the caller's tenant is t1, not scope.id
				expect(() => setOperatorScope(j.api, scope, null)).toThrow();
				expect(j.value).toBeUndefined();
			});

			it('a validly signed reasonless cookie for a company that is not the caller’s own is invalid', () => {
				expect(
					readOperatorScope(jar(signed({ ...scope, pid: PERSON, exp: exp(), reason: null })).api)
				).toEqual({ state: 'invalid' });
			});

			it('stops being valid when the caller’s tenant is no longer that company (fail closed)', () => {
				const entered = own();
				setOperatorScope(entered.api, scope, null);
				expect(readOperatorScope(jar(entered.value, PERSON, 't-other').api)).toEqual({
					state: 'invalid'
				});
			});

			it('a reason given for the own company would still be signed as given (the endpoint passes null)', () => {
				const j = own();
				setOperatorScope(j.api, scope, REASON);
				expect(readOperatorScope(j.api)).toEqual(valid(scope));
			});
		});

		it('never reaches the scope object pages read (it is beside it, not inside it)', () => {
			const j = jar();
			setOperatorScope(j.api, scope, REASON);
			expect(getOperatorScope(j.api)).toEqual(scope);
			expect(JSON.stringify(getOperatorScope(j.api))).not.toContain('4412');
		});
	});

	describe('bound to the person who entered the context', () => {
		it('valid for the person it was signed for', () => {
			const j = jar();
			setOperatorScope(j.api, scope, REASON);
			expect(readOperatorScope(j.api).state).toBe('valid');
		});

		it('a cookie replayed by another signed-in person is invalid, never valid', () => {
			const entered = jar();
			setOperatorScope(entered.api, scope, REASON);
			const replayed = jar(entered.value, OTHER_PERSON);
			expect(readOperatorScope(replayed.api)).toEqual({ state: 'invalid' });
			expect(getOperatorScope(replayed.api)).toBeNull();
		});

		it('with no access cookie nobody can be shown to own it: invalid', () => {
			const entered = jar();
			setOperatorScope(entered.api, scope, REASON);
			expect(readOperatorScope(jar(entered.value, null).api)).toEqual({ state: 'invalid' });
		});

		it('an old-format cookie (signed, unexpired, no person) fails closed', () => {
			const exp = Math.floor(Date.now() / 1000) + 60;
			expect(readOperatorScope(jar(signed({ ...scope, exp, reason: REASON })).api)).toEqual({
				state: 'invalid'
			});
		});

		it('refuses to write a cookie when the caller is unknown', () => {
			expect(() => setOperatorScope(jar(undefined, null).api, scope, REASON)).toThrow();
		});
	});
});

describe('scope fingerprint (what a page sends to prove which context it shows)', () => {
	const other = { ...scope, id: '9d9c7a52-0c7b-4e8d-8a3e-0e5d3e0b9f11' };
	const as = (person: string | null) => jar(undefined, person).api;
	const fp = (r: Parameters<typeof scopeFingerprint>[0], person: string | null = PERSON) =>
		scopeFingerprint(r, as(person));

	it('is "invalid" for an unusable cookie and for a caller nobody can name', () => {
		expect(fp({ state: 'invalid' })).toBe('invalid');
		expect(fp({ state: 'none' }, null)).toBe('invalid');
		expect(fp(valid(scope), null)).toBe('invalid');
	});

	it('is stable per tenant and differs between tenants', () => {
		const a = fp(valid(scope));
		expect(a).toBe(fp(valid({ ...scope, slug: 'renamed' })));
		expect(a).not.toBe(fp(valid(other)));
		expect(a).not.toBe(fp({ state: 'none' }));
	});

	it('does not depend on the reason: re-entering the same company with another reason keeps the context', () => {
		expect(fp(valid(scope))).toBe(fp({ ...valid(scope), reason: 'Data correction' }));
	});

	it('is bound to the person: "none" and a tenant differ between two people', () => {
		expect(fp({ state: 'none' })).not.toBe(fp({ state: 'none' }, OTHER_PERSON));
		expect(fp(valid(scope))).not.toBe(fp(valid(scope), OTHER_PERSON));
		expect(fp({ state: 'none' })).not.toBe('none');
	});

	it('never reveals the tenant id, slug or name', () => {
		const v = fp(valid(scope));
		expect(v).toMatch(/^[A-Za-z0-9_-]{22,}$/);
		for (const secret of [scope.id, scope.id.replaceAll('-', ''), scope.slug, scope.display_name]) {
			expect(v).not.toContain(secret);
		}
	});

	it('is keyed and domain-separated: the input is "scope-context:<person>:<tenant|none>"', () => {
		const mac = (m: string) =>
			createHmac('sha256', config.SCOPE_COOKIE_SECRET).update(m).digest('base64url');
		expect(fp(valid(scope))).toBe(mac(`scope-context:${PERSON}:${scope.id}`));
		expect(fp({ state: 'none' })).toBe(mac(`scope-context:${PERSON}:none`));
		expect(fp(valid(scope))).not.toBe(
			createHash('sha256').update(scope.id).digest('base64url').slice(0, 43)
		);
	});
});

describe('scope cookie signature is domain-separated from the fingerprint', () => {
	it('a cookie signed without the "scope-cookie:" label (every cookie written before) fails closed', () => {
		const exp = Math.floor(Date.now() / 1000) + 3600;
		const legacy = signed(
			{ ...scope, pid: PERSON, exp, reason: REASON },
			config.SCOPE_COOKIE_SECRET,
			''
		);
		expect(readOperatorScope(jar(legacy).api)).toEqual({ state: 'invalid' });
	});

	it('a fingerprint (visible to page scripts) is not a valid signature for any cookie', () => {
		const exp = Math.floor(Date.now() / 1000) + 3600;
		const payload = Buffer.from(
			JSON.stringify({ ...scope, pid: PERSON, exp, reason: REASON })
		).toString('base64url');
		// The attacker can ask the server for fingerprint(payload as the "tenant"): not reachable
		// through a payload that parses, but the MAC input must differ by label regardless.
		const forged = `${payload}.${createHmac('sha256', config.SCOPE_COOKIE_SECRET)
			.update(`scope-context:${PERSON}:${payload}`)
			.digest('base64url')}`;
		expect(readOperatorScope(jar(forged).api)).toEqual({ state: 'invalid' });
	});
});
