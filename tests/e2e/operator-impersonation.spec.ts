import { expect, test, type Page } from './helpers/test';
import { registerSessionMocks, signInAsTier } from './helpers/sign-in';
import {
	listMockCalls,
	resetMock,
	registerMocks,
	registerMock,
	type MockFixture
} from './helpers/mock';
import { fakeImpersonationToken, fakeTenantDto } from './helpers/fake-jwt';
import { pickCompany } from './helpers/enter-scope';
import { currentFingerprint, SCOPE_CONTEXT_HEADER } from './helpers/scope-fingerprint';
import { mockOrigin } from './helpers/worker-ports';
import { inboxPage, notice, NOTIFICATIONS, unreadCount } from './helpers/notification-fixtures';
import { fake } from '../support/fake/playwright';
import {
	CreateImpersonationSessionResponse,
	ImpersonationContextDto
} from '../../src/lib/api/generated/openapi-zod';

/**
 * Operator impersonation e2e — modal flow + audit-session lifecycle.
 *
 *   Positive:
 *     Modal opens from tenants list row action
 *     Submit with a valid reason → the BFF holds the session's token → Home as the company, under the banner;
 *     a write goes out with the session's token (no X-Tenant-Id)
 *     End impersonation → the session is ended with the operator's own token, back in operator mode; writes go out
 *     as the operator again
 *
 *   Negative:
 *     Reason shorter than 10 chars: form-level error, no POST fires
 *     Backend 403 (permission missing): error surfaces in modal
 */

const TARGET = fakeTenantDto({
	id: '00000000-0000-4000-8000-000000000101',
	slug: 'beta-meds',
	display_name: 'Beta Meds',
	legal_name: 'Beta Meds Ltd'
});

async function signInAsOperator(page: Page) {
	await signInAsTier(page, {
		tier: 'platform-super',
		permissions: ['platform.tenants.view', 'platform.users.impersonate']
	});
	await registerMocks([
		{
			method: 'GET',
			path: '/api/v1/platform/tenants',
			status: 200,
			body: { has_more: false, tenants: [TARGET] }
		}
	]);
}

const SESSION = '00000000-0000-4000-8000-000000000102';
/** The session's synthetic membership (Go derives a UUID from the session). */
const SYNTHETIC = '00000000-0000-4000-8000-000000000103';

/** Who a Bearer the mock received speaks for: the session's `act` names the operator acting as the company. */
const actor = (authorization: string | null) => {
	const payload = JSON.parse(
		Buffer.from((authorization ?? '').split('.')[1] ?? '', 'base64url').toString('utf8') || '{}'
	) as { tenant_id?: string; act?: { session_id?: string } };
	return { tenant: payload.tenant_id, session: payload.act?.session_id };
};

const markAllRead = (token: 'impersonation' | 'own'): MockFixture => ({
	method: 'POST',
	path: `${NOTIFICATIONS}/read-all`,
	token,
	status: 200,
	body: { marked_read: 2 }
});
const markAllReadCalls = async () =>
	(await listMockCalls()).filter((c) => c.path === `${NOTIFICATIONS}/read-all`);

/** Mark all read straight through the proxy, as the page would send it (CSRF token, the page's context). */
async function markAllReadFromPage(page: Page) {
	const csrf = (await page.context().cookies()).find((c) => c.name === 'lk_csrf')?.value ?? '';
	return page.request.post(`/api/v1/notifications/read-all`, {
		data: {},
		headers: {
			'x-csrf-token': csrf,
			[SCOPE_CONTEXT_HEADER]: await currentFingerprint(page.context())
		}
	});
}

const holdsToken = async (page: Page) =>
	(await page.context().cookies()).some((c) => c.name === 'lk_imp');

/**
 * Impersonate Beta Meds from its Companies record and land on its Home. Go's create answer carries the session's own
 * scoped token and no refresh token (the BFF reads the expiry against the real clock, the browser's is pinned, so both
 * instants are real ones); Go answers that token as the company: its capabilities (they carry the session), Home and
 * shell, and `companyFixtures`.
 */
async function impersonateBetaMeds(page: Page, companyFixtures: MockFixture[] = []) {
	await prepareImpersonation(page, companyFixtures);
	await startFromCompanies(page);
}

/** Signed in as the operator, with what Go answers the create, the end and the session's token. */
async function prepareImpersonation(page: Page, companyFixtures: MockFixture[] = []) {
	await signInAsOperator(page);
	const expires = new Date(Date.now() + 30 * 60_000).toISOString();
	await registerMocks([
		{
			method: 'POST',
			path: '/api/v1/platform/impersonation/sessions',
			status: 201,
			body: fake(CreateImpersonationSessionResponse, {
				session_id: SESSION,
				tenant_display_name: 'Beta Meds',
				expires_at_utc: expires,
				access_token: fakeImpersonationToken(SESSION, TARGET.id, SYNTHETIC),
				access_token_expires_at_utc: expires
			})
		},
		{ method: 'DELETE', path: `/api/v1/platform/impersonation/sessions/${SESSION}`, status: 204 }
	]);
	await registerSessionMocks(page, {
		tier: 'tenant-admin',
		token: 'impersonation',
		tenant_id: TARGET.id,
		impersonation: fake(ImpersonationContextDto, {
			session_id: SESSION,
			tenant_display_name: 'Beta Meds'
		})
	});
	await registerMocks(companyFixtures.map((fixture) => ({ ...fixture, token: 'impersonation' })));
}

/** Companies, Beta Meds, Impersonate: lands on the company's Home. Resolves with the create answer the page read. */
async function startFromCompanies(page: Page) {
	await page.goto('/operator/tenants');
	await pickCompany(page, 'Beta Meds');
	await page.getByRole('button', { name: 'Impersonate', exact: true }).click();
	await page
		.getByRole('textbox', { name: /reason/i })
		.fill('Investigating support ticket #LK-1234');
	await page.getByLabel(/duration/i).fill('30');
	const [created] = await Promise.all([
		page.waitForResponse(
			(r) =>
				r.request().method() === 'POST' &&
				new URL(r.url()).pathname === '/api/v1/platform/impersonation/sessions'
		),
		page.getByRole('button', { name: /start impersonation/i }).click()
	]);
	await page.waitForURL(/\/home$/);
	return {
		answer: (await created.json()) as Record<string, unknown>,
		// the BFF's own Set-Cookie headers: what the attributes are (see the held-cookie check below)
		setCookie: (await created.headerValue('set-cookie')) ?? ''
	};
}

/** The marker a test left on `window`: undefined once the document was replaced (a reset reloads the tab). */
const markerOf = (page: Page) =>
	page
		.evaluate(() => (window as unknown as { marker?: string }).marker)
		.catch((e: unknown) => {
			if (e instanceof Error && /execution context was destroyed|navigation/i.test(e.message))
				return undefined;
			throw e;
		});
const mark = (page: Page) =>
	page.evaluate(() => ((window as unknown as { marker: string }).marker = 'still here'));

test.describe('Impersonation — positive', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('open modal from tenants list', async ({ page }) => {
		await signInAsOperator(page);
		await page.goto('/operator/tenants');

		// Row action: Impersonate
		await pickCompany(page, 'Beta Meds');
		await page.getByRole('button', { name: 'Impersonate', exact: true }).click();
		await expect(page.getByRole('heading', { name: /impersonate beta meds/i })).toBeVisible();
	});

	test('start: the BFF acts as the company with the session token; End returns every call to the operator', async ({
		page,
		browserName
	}) => {
		await prepareImpersonation(page, [
			unreadCount(2),
			inboxPage([notice(1), notice(2)]),
			markAllRead('impersonation')
		]);
		const { answer: created, setCookie } = await startFromCompanies(page);

		// the company's Home, under the banner the capabilities carry
		const banner = page.getByRole('region', { name: 'Impersonation session' });
		await expect(banner).toContainText('Impersonating Beta Meds');
		// the browser never holds the token: the create answer it read is scrubbed, the cookie is httpOnly
		expect(created).toMatchObject({ session_id: SESSION });
		expect(created).not.toHaveProperty('access_token');
		expect(created).not.toHaveProperty('token_type');
		expect(JSON.stringify(created)).not.toContain(
			fakeImpersonationToken(SESSION, TARGET.id, SYNTHETIC)
		);
		const held = (await page.context().cookies()).find((c) => c.name === 'lk_imp');
		expect(held?.httpOnly).toBe(true);
		// (the jar proves SameSite where it keeps it: Chromium and Firefox)
		if (browserName !== 'webkit') expect(held?.sameSite).toBe('Strict');
		// SameSite from the BFF's Set-Cookie: WebKit on Windows (Playwright's libcurl port) keeps no SameSite in its jar
		// and reports every cookie as "None", so the jar cannot prove it there (as operator-scope-reason.spec.ts)
		const heldHeader = setCookie.split('\n').find((c) => c.startsWith('lk_imp=')) ?? '';
		expect(heldHeader).toMatch(/;\s*HttpOnly(;|$)/i);
		expect(heldHeader).toMatch(/;\s*SameSite=Strict(;|$)/i);

		// a write, from the page: it goes out as the company
		await page.getByRole('button', { name: /^Notifications/ }).click();
		const inbox = page.getByRole('dialog', { name: 'Notifications' });
		await inbox.getByRole('button', { name: 'Mark all read' }).click();
		await expect.poll(markAllReadCalls).toHaveLength(1);
		const [asCompany] = await markAllReadCalls();
		expect(actor(asCompany!.authorization)).toEqual({ tenant: TARGET.id, session: SESSION });
		// never the operator's scope headers beside the session's token
		expect(asCompany!['x-tenant-id']).toBeNull();
		expect(asCompany!['x-tenant-scope-reason']).toBeNull();

		// End: the session ends with the operator's own token; operator mode again
		await page.keyboard.press('Escape');
		await banner.getByRole('button', { name: 'End impersonation' }).click();
		await page.waitForURL(/\/operator\/tenants$/);
		await expect(banner).toHaveCount(0);
		const ended = (await listMockCalls()).filter((c) => c.method === 'DELETE');
		expect(ended.map((c) => c.path)).toEqual([
			`/api/v1/platform/impersonation/sessions/${SESSION}`
		]);
		expect(actor(ended[0]!.authorization).session).toBeUndefined();
		expect(await holdsToken(page)).toBe(false);

		// a write after the end goes out as the operator
		await registerMock(markAllRead('own'));
		expect((await markAllReadFromPage(page)).status()).toBe(200);
		const writes = await markAllReadCalls();
		expect(writes).toHaveLength(2);
		expect(actor(writes[1]!.authorization).session).toBeUndefined();
	});

	test('the session ended elsewhere: the next call under it resets the page, and the BFF lets go of the token', async ({
		page
	}) => {
		await impersonateBetaMeds(page, [markAllRead('impersonation')]);

		// the page goes quiet (no read of its own may meet the ended session first), then another console ends the
		// session at Go: its token is stale from now on
		await page.goto('about:blank');
		const elsewhere = await fetch(
			`${mockOrigin()}/api/v1/platform/impersonation/sessions/${SESSION}`,
			{ method: 'DELETE' }
		);
		expect(elsewhere.status).toBe(204);

		// Go answers 401 stale_token: the BFF lets go of the token and has the page reset (never a refresh, never the
		// write replayed as the operator)
		const resp = await markAllReadFromPage(page);
		expect(resp.status()).toBe(409);
		expect(await resp.json()).toMatchObject({ error: 'scope_changed' });
		expect(await holdsToken(page)).toBe(false);
		expect((await listMockCalls()).filter((c) => c.path === '/api/v1/auth/refresh')).toHaveLength(
			0
		);
		expect(await markAllReadCalls()).toHaveLength(1);
		// the next load is the operator's own, with no banner
		await page.goto('/operator/tenants');
		await expect(page.getByRole('region', { name: 'Impersonation session' })).toHaveCount(0);
	});

	test('the marketplace purchase goes out as the company, so Go refuses it to the session (never bought as the operator)', async ({
		page
	}) => {
		await impersonateBetaMeds(page);
		const lead = '00000000-0000-4000-8000-0000000000f1';
		const csrf = (await page.context().cookies()).find((c) => c.name === 'lk_csrf')?.value ?? '';
		const resp = await page.request.post('/api/v1/marketplace/purchases', {
			data: { lead_id: lead },
			headers: {
				'x-csrf-token': csrf,
				[SCOPE_CONTEXT_HEADER]: await currentFingerprint(page.context())
			}
		});
		expect(resp.status()).toBe(403);
		expect(await resp.json()).toMatchObject({ error: 'impersonation_not_allowed' });
		const [purchase] = (await listMockCalls()).filter((c) =>
			c.path.endsWith('/marketplace/purchases')
		);
		expect(actor(purchase!.authorization)).toEqual({ tenant: TARGET.id, session: SESSION });
	});

	test('another tab: reset when the session starts (its calls refused meanwhile) and again when it ends', async ({
		page,
		context
	}) => {
		await prepareImpersonation(page);
		const other = await context.newPage();
		await other.goto('/operator/tenants');
		await other.locator('html[data-hydrated="true"]').waitFor({ state: 'attached' });
		const shownByOther = await currentFingerprint(context);
		await mark(other);

		await startFromCompanies(page);
		// told over the BroadcastChannel: the other tab reloads into the session's context
		await expect.poll(() => markerOf(other)).toBeUndefined();
		// a call that still carries what it showed before is refused before Go
		const csrf = (await context.cookies()).find((c) => c.name === 'lk_csrf')?.value ?? '';
		const stale = await other.request.get('/api/v1/platform/tenants', {
			headers: { 'x-csrf-token': csrf, [SCOPE_CONTEXT_HEADER]: shownByOther }
		});
		expect(stale.status()).toBe(409);
		expect(await stale.json()).toMatchObject({ error: 'scope_changed' });

		// End in the first tab: the other one is reset again, into the operator's context
		await other.locator('html[data-hydrated="true"]').waitFor({ state: 'attached' });
		await mark(other);
		await page
			.getByRole('region', { name: 'Impersonation session' })
			.getByRole('button', { name: 'End impersonation' })
			.click();
		await page.waitForURL(/\/operator\/tenants$/);
		await expect.poll(() => markerOf(other)).toBeUndefined();
		await expect(other.getByRole('region', { name: 'Impersonation session' })).toHaveCount(0);
	});
});

test.describe('Impersonation — negative', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('reason shorter than 10 chars: form rejects before any POST', async ({ page }) => {
		await signInAsOperator(page);
		await page.goto('/operator/tenants');
		await pickCompany(page, 'Beta Meds');
		await page.getByRole('button', { name: 'Impersonate', exact: true }).click();
		await page.getByRole('textbox', { name: /reason/i }).fill('too short');
		await page.getByLabel(/duration/i).fill('30');
		await page.getByRole('button', { name: /start impersonation/i }).click();
		// Field-level error (the schema's message), the dialog stays open and nothing was sent
		await expect(page.getByRole('textbox', { name: /reason/i })).toHaveAttribute(
			'aria-invalid',
			'true'
		);
		await expect(page.getByRole('heading', { name: /impersonate beta meds/i })).toBeVisible();
		expect(
			(await listMockCalls()).filter((c) => c.path === '/api/v1/platform/impersonation/sessions')
		).toEqual([]);
	});

	test('backend 403 (missing permission): error in form banner', async ({ page }) => {
		await signInAsOperator(page);
		await registerMock({
			method: 'POST',
			path: '/api/v1/platform/impersonation/sessions',
			status: 403,
			body: {
				error: 'permission_denied',
				message: 'platform.users.impersonate required'
			}
		});

		await page.goto('/operator/tenants');
		await pickCompany(page, 'Beta Meds');
		await page.getByRole('button', { name: 'Impersonate', exact: true }).click();
		await page
			.getByRole('textbox', { name: /reason/i })
			.fill('Investigating support ticket #LK-1234');
		await page.getByLabel(/duration/i).fill('30');
		await page.getByRole('button', { name: /start impersonation/i }).click();

		// Banner with backend message
		await expect(page.getByText(/permission|denied|required/i).first()).toBeVisible({
			timeout: 5000
		});
		// Dialog stays open
		await expect(page.getByRole('heading', { name: /impersonate beta meds/i })).toBeVisible();
	});
});
