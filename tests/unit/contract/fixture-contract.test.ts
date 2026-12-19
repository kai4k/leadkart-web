import { describe, expect, it } from 'vitest';
import { endpoints } from '#lib/api/generated/openapi-zod.ts';
import {
	SPEC_OVERRIDES,
	UNVALIDATED_PATHS,
	assertFixtures,
	fileTypeError,
	findEndpoint,
	validateFixture
} from '../../e2e/helpers/contract.ts';
import {
	CapabilitiesDto,
	LoginResponse,
	SessionDto,
	TenantDto,
	UserDto
} from '#lib/api/generated/index.ts';
import {
	fakeCapabilitiesResponse,
	fakeLoginResponse,
	fakeSessionDto,
	fakeTenantDto,
	fakeUserDto,
	TEST_MEMBERSHIP_ID
} from '../../e2e/helpers/fake-jwt.ts';
import type { MockFixture } from '../../e2e/helpers/mock.ts';

const fx = (
	f: Partial<MockFixture> & Pick<MockFixture, 'method' | 'path' | 'status'>
): MockFixture => f;

describe('validateFixture', () => {
	it('accepts a body that parses with the Go schema', () => {
		expect(
			validateFixture(
				fx({
					method: 'GET',
					path: '/api/v1/users',
					status: 200,
					body: { users: [], has_more: false }
				})
			)
		).toBeNull();
	});

	it('accepts a file answer only on a Go route, typed as no JSON and without a body', () => {
		const file = (over: Partial<MockFixture>, type = 'text/csv') =>
			validateFixture(
				fx({
					method: 'GET',
					path: '/api/v1/purchase/job-work-returns/export',
					status: 200,
					text: 'a',
					headers: { 'content-type': type },
					...over
				})
			);
		expect(file({})).toBeNull();
		// the JSON route itself: an export is the one place JSON is a file
		const list = '/api/v1/purchase/job-work-returns';
		expect(file({ path: list }, 'application/json')).toMatch(/non-JSON/);
		expect(file({ headers: undefined })).toMatch(/non-JSON/);
		expect(file({ body: {} })).toMatch(/cannot also have/);
		expect(file({ path: '/api/v1/purchase/nothing' })).toMatch(/not a route/);
	});
	it('rejects a body that is not the Go shape (legacy cursor envelope)', () => {
		const err = validateFixture(
			fx({
				method: 'GET',
				path: '/api/v1/users',
				status: 200,
				body: { users: [], next_cursor: null }
			})
		);
		expect(err).toContain('has_more');
	});

	it('rejects a route that is not in the Go spec', () => {
		expect(
			validateFixture(fx({ method: 'GET', path: '/api/v1/no/such/route', status: 200, body: {} }))
		).toContain('not a route');
	});

	it('skips the unvalidated areas by default and validates them when strict', () => {
		const f = fx({ method: 'GET', path: '/api/v1/platform/persons', status: 200, body: {} });
		expect(validateFixture(f)).toBeNull();
		expect(validateFixture(f, { strict: true })).not.toBeNull();
	});

	it('validates the CRM, orders, dispatch, inventory and Home areas the pin made Go routes', () => {
		for (const path of [
			'/api/v1/crm/not-a-go-route',
			'/api/v1/orders/not-a-go-route',
			'/api/v1/dispatch/not-a-go-route',
			'/api/v1/home/not-a-go-route'
		])
			expect(validateFixture(fx({ method: 'GET', path, status: 200, body: {} })), path).toContain(
				'not a route'
			);
	});

	it('rejects a body on a 204 route', () => {
		expect(
			validateFixture(
				fx({
					method: 'POST',
					path: '/api/v1/auth/logout',
					status: 200,
					body: { ok: true }
				})
			)
		).toContain('answers 204');
	});

	it('accepts a bodyless 204 on a 204 route and rejects 200-without-204 status', () => {
		const path = '/api/v1/auth/logout';
		expect(validateFixture(fx({ method: 'POST', path, status: 204 }))).toBeNull();
		expect(validateFixture(fx({ method: 'POST', path, status: 200 }))).toContain('answers 204');
	});

	// ADR 0074: a mutation answers the resource as GET returns it, or 204 with nothing when the caller cannot read it
	it('a mutation that answers a DTO may also answer a bodyless 204, only where Go documents that 204', () => {
		// `POST /crm/leads/{id}/stage` documents 200 (the lead) and 204 (the caller cannot read it)
		const stage = `/api/v1/crm/leads/${TEST_MEMBERSHIP_ID}/stage`;
		// (strict: the CRM paths are still exempt from fixture checks until the Leads rebuild)
		expect(
			validateFixture(fx({ method: 'POST', path: stage, status: 204 }), { strict: true })
		).toBeNull();
		expect(
			validateFixture(fx({ method: 'POST', path: stage, status: 204, body: {} }), { strict: true })
		).not.toBeNull();
		// `POST /users/{id}/departures` documents only 200: a 204 is not an answer Go gives
		const deactivate = `/api/v1/users/${TEST_MEMBERSHIP_ID}/departures`;
		expect(validateFixture(fx({ method: 'POST', path: deactivate, status: 204 }))).not.toBeNull();
		expect(
			validateFixture(fx({ method: 'POST', path: deactivate, status: 200, body: fakeUserDto() }))
		).toBeNull();
		expect(
			validateFixture(
				fx({ method: 'POST', path: deactivate, status: 200, body: { membership_id: 'x' } })
			)
		).not.toBeNull();
	});

	it('a read never answers 204 (only a mutation can have no view of what it wrote)', () => {
		expect(
			validateFixture(
				fx({ method: 'GET', path: `/api/v1/users/${TEST_MEMBERSHIP_ID}`, status: 204 })
			)
		).toContain('returns a body');
	});

	it('rejects a 204 fixture on a route that returns a body', () => {
		expect(validateFixture(fx({ method: 'GET', path: '/api/v1/users', status: 204 }))).toContain(
			'returns a body'
		);
	});

	it('accepts every tenant status Go can send', () => {
		for (const status of ['pending', 'suspended', 'active'] as const) {
			expect(
				validateFixture(
					fx({
						method: 'GET',
						path: `/api/v1/tenants/${fakeTenantDto().id}`,
						status: 200,
						body: fakeTenantDto({ status })
					})
				)
			).toBeNull();
		}
	});

	it("requires Go's ErrorResponse on error statuses", () => {
		const err = validateFixture(
			fx({
				method: 'POST',
				path: '/api/v1/auth/login',
				status: 401,
				body: { code: 'invalid_credentials' }
			})
		);
		expect(err).toContain('ErrorResponse');
		expect(
			validateFixture(
				fx({
					method: 'POST',
					path: '/api/v1/auth/login',
					status: 401,
					body: { error: 'invalid_credentials' }
				})
			)
		).toBeNull();
	});

	it('accepts a redirect on a real route and rejects one on a route Go does not have', () => {
		const id = TEST_MEMBERSHIP_ID;
		const headers = { location: '/elsewhere' };
		const ok = fx({ method: 'GET', path: `/api/v1/users/${id}`, status: 302, headers });
		expect(validateFixture(ok)).toBeNull();
		const ghost = fx({ method: 'GET', path: '/api/v1/things/1', status: 302, headers });
		expect(validateFixture(ghost)).toContain('not a route');
	});

	it('matches wildcard fixtures against routes under the prefix', () => {
		expect(
			validateFixture(
				fx({
					method: 'GET',
					path: '/api/v1/users*',
					status: 200,
					body: { users: [], has_more: false }
				})
			)
		).toBeNull();
		expect(
			validateFixture(
				fx({ method: 'GET', path: '/api/v1/nothing*', status: 404, body: { error: 'x' } })
			)
		).toContain('not a route');
	});

	it('assertFixtures lists every offending fixture', () => {
		expect(() =>
			assertFixtures([
				fx({
					method: 'GET',
					path: '/api/v1/users',
					status: 200,
					body: { users: [], has_more: false }
				}),
				fx({ method: 'GET', path: '/api/v1/ghost', status: 200, body: {} })
			])
		).toThrow(/GET \/api\/v1\/ghost \[200\]/);
	});
});

describe('validateFixture: a file answer is only what Go declares for that status', () => {
	const csv = (over: Partial<MockFixture>) =>
		validateFixture(
			fx({
				method: 'GET',
				path: '/api/v1/purchase/job-work-returns/export',
				status: 200,
				text: 'a',
				headers: { 'content-type': 'text/csv; charset=utf-8' },
				...over
			})
		);

	it('accepts the declared type, parameters and all, as text or as chunks', () => {
		expect(csv({})).toBeNull();
		expect(csv({ text: undefined, chunks: ['a'] })).toBeNull();
	});

	it('refuses a non-JSON type the route does not declare', () => {
		const xlsx = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
		expect(csv({ headers: { 'content-type': xlsx } })).toMatch(/does not declare/);
	});

	it('refuses a file on a JSON-only route', () => {
		expect(
			csv({
				path: '/api/v1/purchase/job-work-balances',
				headers: { 'content-type': 'text/html' }
			})
		).toMatch(/does not declare text\/html/);
	});

	it('refuses a file on a mutation that answers 204', () => {
		expect(
			validateFixture(
				fx({
					method: 'POST',
					path: '/api/v1/auth/logout',
					status: 204,
					text: 'a',
					headers: { 'content-type': 'text/plain' }
				})
			)
		).toMatch(/does not declare/);
	});

	it('refuses a file on an error status, with or without a body', () => {
		expect(csv({ status: 403, body: { error: 'forbidden' } })).toMatch(/error status|body/);
		expect(csv({ status: 403 })).toMatch(/only a 2xx/);
		expect(csv({ status: 500 })).toMatch(/only a 2xx/);
		expect(csv({ status: 302 })).toMatch(/only a 2xx/);
	});

	it('refuses `body` beside a file, and `text` beside `chunks`', () => {
		expect(csv({ body: {} })).toMatch(/cannot also have a `body`/);
		expect(csv({ chunks: ['b'] })).toMatch(/both `text` and `chunks`/);
	});

	it('allows a JSON file only on an export route that declares it (`format=json`)', () => {
		const declared = ['application/json', 'text/csv'];
		expect(fileTypeError('/api/v1/leads/export', declared, 'application/json')).toBeNull();
		expect(fileTypeError('/api/v1/leads/export', ['text/csv'], 'application/json')).toMatch(
			/does not declare/
		);
		expect(fileTypeError('/api/v1/leads', declared, 'application/json')).toMatch(/non-JSON/);
	});
});

describe('findEndpoint: a parameter matches only a parameter', () => {
	it('a template expression in a web path does not match a literal Go segment', () => {
		// Go has GET /api/v1/auth/me/capabilities; `${x}` there is a web variable, not Go's literal `me`.
		expect(findEndpoint('GET', '/api/v1/auth/${x}/capabilities')).toBeUndefined();
		expect(findEndpoint('GET', '/api/v1/auth/me/capabilities')).toBeDefined();
	});

	it('a template expression matches a Go parameter, and a literal id too', () => {
		expect(findEndpoint('GET', '/api/v1/users/${id}')).toBeDefined();
		expect(findEndpoint('GET', `/api/v1/users/${TEST_MEMBERSHIP_ID}`)).toBeDefined();
	});

	it('an empty segment matches nothing', () => {
		expect(findEndpoint('GET', '/api/v1/users/')).toBeUndefined();
	});
});

describe('fixture guard gaps', () => {
	it('a success status must be one Go documents for the operation (POST /roles is 201)', () => {
		const body = {
			id: TEST_MEMBERSHIP_ID,
			tenant_id: TEST_MEMBERSHIP_ID,
			name: 'Auditor',
			is_active: true,
			is_system_default: false,
			is_super_admin: false,
			hierarchy_level: 5,
			permissions: [],
			created_at: '2026-11-20T10:00:00Z'
		};
		expect(
			validateFixture(fx({ method: 'POST', path: '/api/v1/roles', status: 200, body }))
		).toContain('201');
		expect(
			validateFixture(fx({ method: 'POST', path: '/api/v1/roles', status: 201, body }))
		).toBeNull();
	});

	it('a create answers 201 `{ id }` to a caller who cannot read; the dropped role_id alias is refused', () => {
		expect(
			validateFixture(
				fx({ method: 'POST', path: '/api/v1/users', status: 201, body: { id: TEST_MEMBERSHIP_ID } })
			)
		).toBeNull();
		expect(
			validateFixture(
				fx({
					method: 'POST',
					path: '/api/v1/roles',
					status: 201,
					body: { role_id: TEST_MEMBERSHIP_ID }
				})
			)
		).not.toBeNull();
		// `{ id }` is a create's answer only: an update of an existing resource has no such shape
		expect(
			validateFixture(
				fx({
					method: 'PATCH',
					path: `/api/v1/roles/${TEST_MEMBERSHIP_ID}`,
					status: 200,
					body: { id: TEST_MEMBERSHIP_ID }
				})
			)
		).not.toBeNull();
	});

	it('an error fixture needs a non-empty string error code', () => {
		const path = '/api/v1/auth/login';
		for (const body of [{ error: '' }, { error: 7 }, {}]) {
			expect(
				validateFixture(fx({ method: 'POST', path, status: 401, body })),
				JSON.stringify(body)
			).not.toBeNull();
		}
	});

	it('an error status Go does not document for that operation is refused; the platform ones always pass', () => {
		const body = { error: 'whatever' };
		const path = '/api/v1/auth/login';
		const undocumented = validateFixture(fx({ method: 'POST', path, status: 409, body }));
		expect(undocumented).toContain('does not document a 409');
		for (const status of [401, 429, 500, 502, 503, 504]) {
			expect(
				validateFixture(fx({ method: 'POST', path, status, body })),
				String(status)
			).toBeNull();
		}
	});

	it('a documented error status passes (POST /roles documents 403 and 409)', () => {
		const body = { error: 'role_in_use' };
		expect(
			validateFixture(fx({ method: 'POST', path: '/api/v1/roles', status: 409, body }))
		).toBeNull();
	});

	it('a wildcard fixture does not inherit an exact-path exemption', () => {
		// `^/api/v1/platform/persons$` is exempt as an exact path only; a wildcard reaches other routes.
		const f = fx({ method: 'GET', path: '/api/v1/platform/persons*', status: 200, body: {} });
		expect(validateFixture(f)).not.toBeNull();
		const exact = fx({ method: 'GET', path: '/api/v1/platform/persons', status: 200, body: {} });
		expect(validateFixture(exact)).toBeNull();
	});
});

describe('fake builders are Go-valid', () => {
	it.each([
		['fakeTenantDto', TenantDto, fakeTenantDto()],
		['fakeUserDto', UserDto, fakeUserDto()],
		['fakeSessionDto', SessionDto, fakeSessionDto()],
		['fakeCapabilitiesResponse', CapabilitiesDto, fakeCapabilitiesResponse()],
		['fakeLoginResponse', LoginResponse, fakeLoginResponse()]
	])('%s parses with the generated Go schema', (_n, schema, body) => {
		const r = schema.safeParse(body);
		expect(r.success, r.success ? '' : r.error.message).toBe(true);
	});
});

describe('fake builders send what Go sends', () => {
	it('fakeUserDto omits empty optionals (Go: omitzero) even when an override is empty', () => {
		const u = fakeUserDto({ designation: '', department: 'Sales' });
		expect(u).not.toHaveProperty('designation');
		expect(u).not.toHaveProperty('status_message');
		expect(u.department).toBe('Sales');
		expect(fakeUserDto()).not.toHaveProperty('left_at');
	});

	it('fakeTenantDto omits empty optionals and has no admin_email (removed from Go TenantDto)', () => {
		const t = fakeTenantDto({ gst_number: '' }) as unknown as Record<string, unknown>;
		for (const k of ['gst_number', 'pan_number', 'admin_phone', 'admin_email'])
			expect(t, k).not.toHaveProperty(k);
		expect(fakeTenantDto({ gst_number: '27AAAPL1234C1Z1' }).gst_number).toBe('27AAAPL1234C1Z1');
	});
});

// ADR 0076 Phase A routes, validated against the generated contract.
describe('ADR 0076 routes', () => {
	const ROW = {
		id: '00000000-0000-4000-8000-0000000000a1',
		kind: 'read',
		operator_person_id: '00000000-0000-4000-8000-0000000000b1',
		tenant_id: '00000000-0000-4000-8000-0000000000c1',
		method: 'GET',
		route: 'GET /api/v1/users/{userId}',
		status: 200,
		reason: 'Support ticket',
		occurred_at: '2026-11-26T09:00:00Z',
		duration_ms: 4
	};
	const audit = (body: unknown, status = 200) =>
		fx({ method: 'GET', path: '/api/v1/platform/audit/access', status, body });
	const transfer = (body: unknown, status = 200) =>
		fx({ method: 'POST', path: '/api/v1/users/m1/reports/transfer', status, body });

	it('accepts what Go documents for the platform-access trail', () => {
		expect(validateFixture(audit({ entries: [ROW], has_more: false }))).toBeNull();
	});
	it('refuses a trail row without its reason (Go always sends one)', () => {
		const { reason: _r, ...bad } = ROW;
		expect(validateFixture(audit({ entries: [bad], has_more: false }))).not.toBeNull();
	});
	it('accepts the reports-transfer answer and refuses an unknown skipped code', () => {
		expect(
			validateFixture(
				transfer({
					moved: [ROW.id],
					skipped: [{ user_id: ROW.tenant_id, code: 'insufficient_rank' }]
				})
			)
		).toBeNull();
		expect(
			validateFixture(
				transfer({ moved: [], skipped: [{ user_id: ROW.tenant_id, code: 'made_up' }] })
			)
		).not.toBeNull();
	});
	it('still refuses a route nobody documents', () => {
		expect(
			validateFixture(
				fx({ method: 'GET', path: '/api/v1/platform/audit/other', status: 200, body: {} })
			)
		).toContain('not a route');
	});
	it('the generated contract carries the ADR 0076 routes (no hand-copied list)', () => {
		for (const [method, path] of [
			['get', '/api/v1/platform/audit/access'],
			['post', '/api/v1/users/{userId}/reports/transfer']
		]) {
			expect(
				endpoints.some((g) => g.method === method && g.path.replace(/:(\w+)/g, '{$1}') === path),
				`${method} ${path}`
			).toBe(true);
		}
	});
});

describe('guard configuration', () => {
	it('keeps the unvalidated list exactly as agreed (each later task deletes its own entry)', () => {
		expect(UNVALIDATED_PATHS.map((re) => re.source)).toEqual(EXPECTED_UNVALIDATED);
	});

	it('every spec override names the Go file that proves it', () => {
		for (const o of SPEC_OVERRIDES) expect(o.reason).toMatch(/leadkart-go[\\/].+\.go/);
	});
});

// Pinned on purpose: adding an entry here must be a reviewed change.
const EXPECTED_UNVALIDATED: string[] = [String.raw`^\/api\/v1\/platform\/persons$`];

describe('a file answer', () => {
	const id = '00000000-0000-4000-8000-000000000001';
	const file = (over: Partial<MockFixture>): MockFixture => ({
		method: 'GET',
		path: `/api/v1/documents/purchase-order/${id}`,
		status: 200,
		bodyBase64: 'JVBERi0=',
		...over
	});

	it('passes as bytes on a status Go documents for the route', () => {
		expect(validateFixture(file({}))).toBeNull();
	});

	it('is refused on another status, and a JSON route never takes bytes', () => {
		expect(validateFixture(file({ status: 201 }))).not.toBeNull();
		expect(validateFixture(file({ path: `/api/v1/purchase/orders/${id}` }))).not.toBeNull();
	});
});
