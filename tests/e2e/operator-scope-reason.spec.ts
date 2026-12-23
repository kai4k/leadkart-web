import { expect, test, type Page } from './helpers/test';
import AxeBuilder from '@axe-core/playwright';
import { signInAsTier } from './helpers/sign-in';
import { listMockCalls, registerMocks, resetMock } from './helpers/mock';
import {
	fakeAccessToken,
	fakeTenantDto,
	TEST_TENANT_ID,
	TEST_TENANT_SLUG
} from './helpers/fake-jwt';
import {
	E2E_SCOPE_REASON,
	enterAcme,
	giveScopeReason,
	openCompany,
	pickCompany
} from './helpers/enter-scope';
import { settingsFixture } from '../unit/features/company-settings/fixtures';
import { mockOrigin } from './helpers/worker-ports';
import { animationsEnded } from './helpers/settle';
import { fake, fakePage } from '../support/fake/playwright.ts';
import { EntitlementDto } from '#lib/api/generated/contract/platform.ts';
import { StepUpResponse } from '../../src/lib/api/generated/contract/auth';

/**
 * ADR 0076 P3: LeadKart staff give a reason before acting inside a company. Go refuses a foreign X-Tenant-Id
 * without X-Tenant-Scope-Reason (400 `tenant_scope_reason_required`); the BFF keeps the reason in the signed,
 * httpOnly scope cookie and is its only writer, exactly like X-Tenant-Id.
 *
 *   - opening a company asks for the reason first; Cancel enters nothing
 *   - the reason never appears in the URL; every scoped Go call carries it beside X-Tenant-Id
 *   - a reason the browser supplies itself never reaches Go
 *   - the BFF refuses an entry without a usable reason (400, no cookie), and CSRF still comes first
 *   - the operator's own company (Go asks no reason there) enters with the slug alone and sends no reason
 *     header; "own" is decided by the BFF from the caller's tenant id, never from the request
 *   - Go asks the reason on the `/tenants/{id}/...` path door too (modelled by the mock): the list's lifecycle
 *     action enters the company first, and Suspend in its settings carries the reason
 *   - the dialog has no serious / critical a11y violations
 */

const ACME = fakeTenantDto({
	id: '00000000-0000-4000-8000-0000000000a1',
	slug: 'acme-pharma',
	display_name: 'Acme Pharma',
	legal_name: 'Acme Pharma Pvt Ltd'
});

async function operator(page: Page) {
	await signInAsTier(page, {
		tier: 'platform-super',
		permissions: ['platform.tenants.view', 'platform.tenants.manage'],
		is_super_user: true,
		tenant_id: TEST_TENANT_ID,
		tenant_slug: TEST_TENANT_SLUG
	});
	await registerMocks([
		{
			method: 'GET',
			path: '/api/v1/platform/tenants',
			status: 200,
			body: { has_more: false, tenants: [ACME] }
		},
		{ method: 'GET', path: `/api/v1/tenants/${ACME.id}`, status: 200, body: ACME },
		{
			method: 'GET',
			path: '/api/v1/tenants',
			status: 200,
			body: { has_more: false, tenants: [ACME] }
		},
		{ method: 'GET', path: '/api/v1/users', status: 200, body: { users: [], has_more: false } }
	]);
	await page.goto('/operator/tenants');
	await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
}

const reasonDialog = (page: Page) => page.getByRole('dialog', { name: 'Enter Acme Pharma' });

test.describe('Entering a company asks for a reason (ADR 0076 P3)', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('the reason dialog opens first; Cancel enters nothing', async ({ page, context }) => {
		await operator(page);
		await openCompany(page, 'Acme Pharma');
		await expect(reasonDialog(page)).toBeVisible();
		await reasonDialog(page).getByRole('button', { name: 'Cancel' }).click();
		await expect(reasonDialog(page)).toHaveCount(0);
		expect(new URL(page.url()).pathname).toBe('/operator/tenants');
		expect((await context.cookies()).some((c) => c.name === 'lk_op_tenant')).toBe(false);
	});

	test('the operator’s own company asks nothing: it enters at once (Go asks only for another company)', async ({
		page
	}) => {
		const OWN = fakeTenantDto({
			id: TEST_TENANT_ID,
			slug: TEST_TENANT_SLUG,
			display_name: 'LeadKart HQ',
			legal_name: 'LeadKart Pvt Ltd'
		});
		await operator(page);
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/platform/tenants',
				status: 200,
				body: { has_more: false, tenants: [OWN, ACME] }
			},
			{
				method: 'GET',
				path: '/api/v1/tenants',
				query: { slug: OWN.slug },
				status: 200,
				body: { has_more: false, tenants: [OWN] }
			},
			{ method: 'GET', path: `/api/v1/tenants/${OWN.id}`, status: 200, body: OWN }
		]);
		await page.goto('/operator/tenants');
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		const entry = page.waitForRequest(
			(r) => r.method() === 'POST' && new URL(r.url()).pathname === '/api/operator/scope'
		);
		// a row opens the company beside the list; "Open company" is the one entry
		await openCompany(page, 'LeadKart HQ');
		// the slug alone: no placeholder reason is invented for the own company
		expect((await entry).postDataJSON()).toEqual({ slug: OWN.slug });
		await page.waitForURL(/\/operator\/scope\/profile$/);
		await expect(page.getByRole('dialog', { name: /^Enter / })).toHaveCount(0);
		// Go asks no reason for the caller's own company, so the BFF sends none: X-Tenant-Id only
		await expect
			.poll(async () => (await listMockCalls()).some((c) => c['x-tenant-id'] === OWN.id))
			.toBe(true);
		const scoped = (await listMockCalls()).filter((c) => c['x-tenant-id'] === OWN.id);
		expect(scoped.every((c) => c['x-tenant-scope-reason'] === null)).toBe(true);
	});

	test('the BFF decides "own" itself: the own slug needs no reason, a body claiming "own" for another company does not help', async ({
		page,
		context
	}) => {
		const OWN = fakeTenantDto({
			id: TEST_TENANT_ID,
			slug: TEST_TENANT_SLUG,
			display_name: 'LeadKart HQ',
			legal_name: 'LeadKart Pvt Ltd'
		});
		await operator(page);
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/tenants',
				query: { slug: OWN.slug },
				status: 200,
				body: { has_more: false, tenants: [OWN] }
			}
		]);
		const post = (body: Record<string, unknown>) =>
			page.evaluate(async (b) => {
				const csrf = document.cookie.match(/(?:^|; )lk_csrf=([^;]+)/)?.[1] ?? '';
				const r = await window.specFetch('/api/operator/scope', {
					method: 'POST',
					headers: {
						'content-type': 'application/json',
						'x-csrf-token': decodeURIComponent(csrf),
						'x-tenant-id': b.tenant_id as string
					},
					body: JSON.stringify(b)
				});
				return { status: r.status, body: (await r.json()) as { error?: string; errors?: unknown } };
			}, body);

		// another company, with the browser claiming it is "own" in the body and a header: still refused
		const tampered = await post({ slug: ACME.slug, own: true, is_own: true, tenant_id: OWN.id });
		expect(tampered.status).toBe(400);
		expect(tampered.body).toMatchObject({
			error: 'tenant_scope_reason_required',
			errors: { reason: ['required'] }
		});
		expect((await context.cookies()).some((c) => c.name === 'lk_op_tenant')).toBe(false);

		// the operator's own company: no reason needed (the BFF compares the resolved id with the caller's)
		const own = await post({ slug: OWN.slug, tenant_id: OWN.id });
		expect(own.status).toBe(200);
		expect((await context.cookies()).some((c) => c.name === 'lk_op_tenant')).toBe(true);
	});

	test('while the entry runs a live region says "Opening Acme Pharma…"', async ({ page }) => {
		await operator(page);
		await page.route('**/api/operator/scope', async (route) => {
			if (route.request().method() === 'POST') await new Promise((r) => setTimeout(r, 1200));
			await route.continue();
		});
		await openCompany(page, 'Acme Pharma');
		// in the page before anything runs, so assistive technology announces the text when it appears
		await expect(reasonDialog(page).getByTestId('enter-scope-status')).toHaveAttribute(
			'role',
			'status'
		);
		await reasonDialog(page)
			.getByLabel(/^Reason/)
			.selectOption({ label: 'Customer support request' });
		await reasonDialog(page).getByRole('button', { name: 'Enter company' }).click();
		await expect(reasonDialog(page).getByTestId('enter-scope-status')).toHaveText(
			'Opening Acme Pharma…'
		);
		await page.waitForURL(/\/operator\/scope\/profile$/);
	});

	test('"Other" without details is refused in the dialog and nothing is sent', async ({ page }) => {
		await operator(page);
		await openCompany(page, 'Acme Pharma');
		await reasonDialog(page)
			.getByLabel(/^Reason/)
			.selectOption({ label: 'Other' });
		await reasonDialog(page).getByRole('button', { name: 'Enter company' }).click();
		await expect(reasonDialog(page).getByText('Describe the reason.')).toBeVisible();
		expect(new URL(page.url()).pathname).toBe('/operator/tenants');
	});

	test('entering: no reason in the URL, and every scoped Go call carries it beside X-Tenant-Id', async ({
		page,
		context
	}) => {
		await operator(page);
		await openCompany(page, 'Acme Pharma');
		const entered = page.waitForResponse(
			(r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/operator/scope'
		);
		await giveScopeReason(page);
		await page.waitForURL(/\/operator\/scope\/profile$/);
		expect(page.url()).not.toContain('support');
		expect(page.url()).not.toContain('ticket');
		expect(new URL(page.url()).search).toBe('');

		// The BFF's own Set-Cookie carries the attributes: WebKit on Windows (Playwright's libcurl port) keeps no
		// SameSite in its cookie jar and reports every cookie as "None", so the jar cannot prove it there.
		const setCookie = (await (await entered).headerValue('set-cookie')) ?? '';
		const scopeCookie = setCookie.split('\n').find((c) => c.startsWith('lk_op_tenant=')) ?? '';
		expect(scopeCookie).toMatch(/;\s*HttpOnly/i);
		expect(scopeCookie).toMatch(/;\s*SameSite=Strict/i);
		const scope = (await context.cookies()).find((c) => c.name === 'lk_op_tenant');
		expect(scope?.httpOnly).toBe(true);

		await expect
			.poll(async () => (await listMockCalls()).some((c) => c['x-tenant-id'] === ACME.id))
			.toBe(true);
		const scoped = (await listMockCalls()).filter((c) => c['x-tenant-id'] === ACME.id);
		expect(scoped.length).toBeGreaterThan(0);
		expect(scoped.every((c) => c['x-tenant-scope-reason'] === E2E_SCOPE_REASON)).toBe(true);
		// the slug lookup that set the context is the operator's own view: no tenant, no reason
		const lookup = (await listMockCalls()).find(
			(c) => c.path === '/api/v1/tenants' && c.query.includes('slug=')
		);
		expect(lookup?.['x-tenant-id']).toBeNull();
		expect(lookup?.['x-tenant-scope-reason']).toBeNull();
	});

	test('a reason the browser supplies never reaches Go: in the context, or outside it', async ({
		page
	}) => {
		await operator(page);
		const spoof = (headers: Record<string, string>) =>
			page.evaluate(
				async (h) => (await window.specFetch('/api/v1/users', { headers: h })).status,
				headers
			);
		// outside a context: neither header is sent at all
		expect(await spoof({ 'X-Tenant-Scope-Reason': 'spoofed reason' })).toBe(200);
		expect((await listMockCalls()).some((c) => c['x-tenant-scope-reason'] !== null)).toBe(false);

		await openCompany(page, 'Acme Pharma');
		await giveScopeReason(page);
		await page.waitForURL(/\/operator\/scope\/profile$/);
		expect(
			await spoof({
				'X-Tenant-Scope-Reason': 'spoofed reason',
				'X-Tenant-Id': '99999999-9999-4999-8999-999999999999'
			})
		).toBe(200);
		const calls = await listMockCalls();
		expect(calls.some((c) => c['x-tenant-scope-reason'] === 'spoofed reason')).toBe(false);
		const users = calls.filter((c) => c.path === '/api/v1/users' && c['x-tenant-id'] === ACME.id);
		expect(users.length).toBeGreaterThan(0);
		expect(users.every((c) => c['x-tenant-scope-reason'] === E2E_SCOPE_REASON)).toBe(true);
	});

	test('the BFF refuses an entry without a usable reason: 400 tenant_scope_reason_required, no cookie', async ({
		page,
		context
	}) => {
		await operator(page);
		const post = (body: Record<string, unknown>) =>
			page.evaluate(async (b) => {
				const csrf = document.cookie.match(/(?:^|; )lk_csrf=([^;]+)/)?.[1] ?? '';
				const r = await window.specFetch('/api/operator/scope', {
					method: 'POST',
					headers: { 'content-type': 'application/json', 'x-csrf-token': decodeURIComponent(csrf) },
					body: JSON.stringify(b)
				});
				return { status: r.status, body: (await r.json()) as { error: string; errors?: unknown } };
			}, body);

		for (const [body, problem] of [
			[{ slug: ACME.slug }, 'required'],
			[{ slug: ACME.slug, reason: '   ' }, 'required'],
			[{ slug: ACME.slug, reason: 'x'.repeat(501) }, 'too_long'],
			[{ slug: ACME.slug, reason: 'ok\r\nX-Tenant-Id: 1' }, 'invalid_characters']
		] as const) {
			const out = await post(body);
			expect(out.status).toBe(400);
			expect(out.body).toEqual({
				error: 'tenant_scope_reason_required',
				message: expect.any(String),
				errors: { reason: [problem] }
			});
		}
		expect((await context.cookies()).some((c) => c.name === 'lk_op_tenant')).toBe(false);
		// refused before Go: no slug lookup happened
		expect(
			(await listMockCalls()).some((c) => c.path === '/api/v1/tenants' && c.query.includes('slug='))
		).toBe(false);
	});

	test('CSRF still comes first: a POST without the token is 403 whatever the reason', async ({
		page
	}) => {
		await operator(page);
		const status = await page.evaluate(async () => {
			const r = await window.specFetch('/api/operator/scope', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ slug: 'acme-pharma', reason: 'Customer support request' })
			});
			return r.status;
		});
		expect(status).toBe(403);
	});

	// Go asks for the reason on the `/tenants/{id}/...` path door too (BFF_API_CHANGES 4m; the mock models it): the
	// list's lifecycle action enters the company first, so suspend runs inside the scope and carries the reason.
	test('lifecycle from the list: the reason, then the company’s settings, where Suspend carries the reason', async ({
		page
	}) => {
		await operator(page);
		const suspendPath = `/api/v1/tenants/${ACME.id}/suspend`;
		await registerMocks([
			{ method: 'POST', path: suspendPath, status: 200, body: { ...ACME, status: 'suspended' } },
			// the company's settings page reads its business rules beside the lifecycle (W6b operator read)
			{
				method: 'GET',
				path: '/api/v1/company/commerce-settings',
				status: 200,
				body: settingsFixture()
			}
		]);
		await pickCompany(page, 'Acme Pharma');
		await page.getByRole('button', { name: 'Manage lifecycle' }).click();
		await giveScopeReason(page);
		await page.waitForURL(/\/operator\/scope\/settings$/);
		expect(new URL(page.url()).search).toBe('');

		await page.getByRole('button', { name: 'Suspend', exact: true }).click();
		// a confirmation is an alertdialog (ConfirmDialog on the alert-dialog primitive)
		const dialog = page.getByRole('alertdialog', { name: 'Suspend Acme Pharma' });
		await dialog.getByLabel(/^Reason/).fill('Unpaid invoices');
		await dialog.getByRole('button', { name: 'Suspend tenant' }).click();
		await expect(page.getByText('Tenant suspended').first()).toBeVisible();

		const suspends = (await listMockCalls()).filter(
			(c) => c.method === 'POST' && c.path === suspendPath
		);
		expect(suspends).toHaveLength(1);
		expect(suspends[0]?.['x-tenant-id']).toBe(ACME.id);
		expect(suspends[0]?.['x-tenant-scope-reason']).toBe(E2E_SCOPE_REASON);
	});

	test('the path door is modelled: an operator call into another company without a reason is refused (400)', async () => {
		const activate = `${mockOrigin()}/api/v1/tenants/${ACME.id}/activate`;
		const operatorToken = fakeAccessToken({ is_platform: true });
		const call = (headers: Record<string, string>) =>
			fetch(activate, {
				method: 'POST',
				headers: { authorization: `Bearer ${operatorToken}`, ...headers }
			});
		await registerMocks([
			{ method: 'POST', path: `/api/v1/tenants/${ACME.id}/activate`, status: 200, body: ACME }
		]);
		const refused = await call({});
		expect(refused.status).toBe(400);
		expect(await refused.json()).toMatchObject({ error: 'tenant_scope_reason_required' });
		expect((await call({ 'x-tenant-scope-reason': 'Customer support request' })).status).toBe(200);
	});

	// Pilots: the row enters the company by slug and lands on its Marketplace page, where the allowance is saved
	// inside the scope (PUT /platform/lead-entitlements/{id} needs it).
	test('pilots: the row enters the scope on Marketplace, and the allowance is saved with the reason', async ({
		page
	}) => {
		await signInAsTier(page, {
			tier: 'platform-super',
			permissions: ['platform.tenants.view', 'platform.lead_entitlements.manage'],
			is_super_user: true,
			tenant_id: TEST_TENANT_ID,
			tenant_slug: TEST_TENANT_SLUG
		});
		const entitlement = fake(EntitlementDto, {
			tenant_id: ACME.id,
			company_name: 'Acme Pharma',
			slug: ACME.slug,
			mode: 'complimentary',
			allowance_total: 20,
			allowance_used: 3,
			allowance_left: 17,
			ends_on: null,
			daily_cap: null,
			used_today: 0,
			set_at: '2026-12-01T00:00:00Z',
			set_by_person_id: null
		});
		const path = `/api/v1/platform/lead-entitlements/${ACME.id}`;
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/platform/lead-entitlements',
				status: 200,
				body: fakePage(() => entitlement, 1, { sort: 'company_name:asc' })
			},
			{
				method: 'GET',
				path: '/api/v1/tenants',
				status: 200,
				body: { has_more: false, tenants: [ACME] }
			},
			{ method: 'GET', path: `/api/v1/tenants/${ACME.id}`, status: 200, body: ACME },
			{ method: 'GET', path, status: 200, body: entitlement },
			{ method: 'PUT', path, status: 200, body: { ...entitlement, allowance_total: 50 } }
		]);
		await page.goto('/supply/pilots');
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		await page.getByRole('button', { name: 'Acme Pharma' }).click();
		await giveScopeReason(page);
		await page.waitForURL(/\/operator\/scope\/marketplace$/);

		await page.getByRole('button', { name: 'Set allowance' }).click();
		const dialog = page.getByRole('dialog', { name: 'Set allowance' });
		await dialog.getByLabel(/^Number of leads/).fill('50');
		await dialog.getByLabel(/^Reason/).fill('Pilot extended');
		await dialog.getByRole('button', { name: 'Set allowance' }).click();

		await expect
			.poll(async () => (await listMockCalls()).some((c) => c.method === 'PUT'))
			.toBe(true);
		const put = (await listMockCalls()).find((c) => c.method === 'PUT');
		expect(put?.['x-tenant-id']).toBe(ACME.id);
		expect(put?.['x-tenant-scope-reason']).toBe(E2E_SCOPE_REASON);
	});

	test('the reason dialog has no serious or critical a11y violations', async ({ page }) => {
		await operator(page);
		await openCompany(page, 'Acme Pharma');
		await expect(reasonDialog(page)).toBeVisible();
		// axe reads colours as painted: a dialog still fading in measures its text against itself (1.04:1)
		await animationsEnded(page);
		const results = await new AxeBuilder({ page })
			.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
			.include('[role="dialog"]')
			.analyze();
		const blocking = results.violations.filter(
			(v) => v.impact === 'critical' || v.impact === 'serious'
		);
		expect(blocking, JSON.stringify(blocking, null, 2)).toEqual([]);
	});
});

test('scoped read after the step-up window asks for a code and resumes', async ({ page }) => {
	await enterAcme(page, {}, 1280);
	const members = { method: 'GET', path: '/api/v1/users' } as const;
	await registerMocks([
		{ ...members, status: 403, body: { error: 'step_up_required' } },
		{
			method: 'POST',
			path: '/api/v1/auth/step-up',
			status: 200,
			body: fake(StepUpResponse, {
				access_token: fakeAccessToken({ is_super_user: true }),
				access_token_expires_at: new Date(Date.now() + 900_000).toISOString()
			})
		}
	]);
	await page.getByRole('link', { name: 'Members' }).click();

	const dialog = page.getByRole('dialog', { name: "Confirm it's you" });
	await expect(dialog).toBeVisible();
	await registerMocks([{ ...members, status: 200, body: { users: [], has_more: false } }]);
	await dialog.getByRole('textbox').fill('123456');
	await dialog.getByRole('button', { name: 'Confirm' }).click();

	await expect(dialog).toBeHidden();
	await expect(page.getByRole('region', { name: 'Team' }).getByRole('alert')).toBeHidden();
	const calls = await listMockCalls();
	expect(calls.filter((c) => c.path === '/api/v1/auth/step-up')).toHaveLength(1);
});
