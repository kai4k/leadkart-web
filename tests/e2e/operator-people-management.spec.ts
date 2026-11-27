import { expect, test, type Page } from './helpers/test';
import { signInAsTier } from './helpers/sign-in';
import {
	listMockCalls,
	listUnregisteredCalls,
	resetMock,
	registerMocks,
	registerMock
} from './helpers/mock';

/**
 * Operator people management e2e — /operator/persons (the People app: the list, the person beside it)
 *
 *   Positive:
 *     The list asks nothing until there is a search; a search of 2+ characters lists the hits of
 *     GET /v1/search?include=persons (Go has no list-every-person route)
 *     Person detail loads + memberships render
 *
 *   Negative:
 *     Person detail 404: not-found alert
 *     Global suspend without reason: form error
 *
 *   Tier:
 *     Tenant user without platform.users.view: redirected away
 */

const PERSON_AAA = {
	id: '00000000-0000-4000-8000-000000000103',
	email: 'alice@acme.test',
	first_name: 'Alice',
	last_name: 'Anderson',
	is_active: true,
	is_globally_suspended: false,
	global_suspension_reason: '',
	created_at: '2026-01-01T00:00:00Z'
};

const UNKNOWN_PERSON_ID = '00000000-0000-4000-8000-0000000000f9';

/** What GET /v1/search answers for a person (Go has no list-every-person route). */
const searchHit = (p: { id: string; email: string; first_name: string; last_name: string }) => ({
	method: 'GET' as const,
	path: '/api/v1/search',
	status: 200,
	body: {
		persons: [{ ...p, created_at: PERSON_AAA.created_at }],
		tenants: [],
		has_partial: false
	}
});

/** Search, then pick the person in the list: they open beside it as page state, never at a URL of their own. */
async function openPerson(page: Page, name: RegExp) {
	await page.goto('/operator/persons');
	await page.waitForSelector('html[data-hydrated="true"]');
	await page.getByRole('searchbox', { name: /search people/i }).fill('ali');
	await page.getByRole('button', { name }).click();
	expect(new URL(page.url()).pathname).toBe('/operator/persons');
}

async function signInAsOperator(page: Page) {
	await signInAsTier(page, {
		tier: 'platform-super',
		permissions: ['platform.users.view', 'platform.users.manage']
	});
}

test.describe('People list — positive', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('nothing is listed until there is a search; the search keeps its text out of the URL', async ({
		page
	}) => {
		await signInAsOperator(page);
		await registerMock({
			method: 'GET',
			path: '/api/v1/search',
			status: 200,
			body: {
				persons: [
					{
						id: PERSON_AAA.id,
						email: PERSON_AAA.email,
						first_name: PERSON_AAA.first_name,
						last_name: PERSON_AAA.last_name,
						created_at: PERSON_AAA.created_at
					}
				],
				tenants: [],
				has_partial: false
			}
		});
		await page.goto('/operator/persons');
		await page.waitForSelector('html[data-hydrated="true"]');
		await expect(page.getByText('Search for a person')).toBeVisible();
		await page.getByRole('searchbox', { name: /search people/i }).fill('ali');
		await expect(page.getByText('Alice Anderson')).toBeVisible();
		await expect(page.getByText('alice@acme.test')).toBeVisible();
		// a person is not linked by id: the row is a button, and the address bar keeps no person identifier
		await expect(page.getByRole('link', { name: /Alice Anderson/ })).toHaveCount(0);
		await expect(page.getByRole('button', { name: /Alice Anderson/ })).toBeVisible();
		expect(new URL(page.url()).search).toBe('');
	});

	test('person detail loads + memberships render', async ({ page }) => {
		await signInAsOperator(page);
		await registerMocks([
			searchHit(PERSON_AAA),
			{
				method: 'GET',
				path: `/api/v1/platform/persons/${PERSON_AAA.id}`,
				status: 200,
				body: PERSON_AAA
			},
			{
				method: 'GET',
				path: `/api/v1/platform/persons/${PERSON_AAA.id}/memberships`,
				status: 200,
				body: { memberships: [] }
			},
			{
				method: 'GET',
				path: '/api/v1/platform/tenants',
				status: 200,
				body: { tenants: [], has_more: false }
			}
		]);
		await openPerson(page, /Alice Anderson/);
		// Person header shows email and name
		await expect(page.getByText('alice@acme.test').first()).toBeVisible({ timeout: 5000 });
		// No activity card: Go has no per-person audit feed, so the page asks for none and shows no failure.
		await expect(page.getByTestId('person-detail')).toBeVisible();
		await expect(page.getByRole('heading', { name: 'Companies' })).toBeVisible();
		await expect(page.getByText(/couldn.t load activity/i)).toHaveCount(0);
		expect((await listMockCalls()).filter((c) => c.path.endsWith('/activity'))).toHaveLength(0);
		expect(await listUnregisteredCalls()).toEqual([]);
	});
});

test.describe('Global suspend dialog on a phone', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	// the REAL global-suspend dialog (person detail), not a styleguide stand-in
	test('at 360x640 its footer buttons are inside the viewport and the body scrolls', async ({
		page
	}) => {
		await page.setViewportSize({ width: 360, height: 640 });
		await signInAsOperator(page);
		await registerMocks([
			searchHit(PERSON_AAA),
			{
				method: 'GET',
				path: `/api/v1/platform/persons/${PERSON_AAA.id}`,
				status: 200,
				body: PERSON_AAA
			},
			{
				method: 'GET',
				path: `/api/v1/platform/persons/${PERSON_AAA.id}/memberships`,
				status: 200,
				body: { memberships: [] }
			},
			{
				method: 'GET',
				path: '/api/v1/platform/tenants',
				status: 200,
				body: { tenants: [], has_more: false }
			}
		]);
		await openPerson(page, /Alice Anderson/);
		await page.getByRole('button', { name: 'Globally suspend' }).first().click();
		const dialog = page.locator('[data-slot="alert-dialog-content"]');
		await expect(dialog).toBeVisible();
		await expect(dialog.getByText('Globally suspend alice@acme.test')).toBeVisible();
		await page.waitForTimeout(300);
		const box = (await dialog.boundingBox())!;
		expect(box.y).toBeGreaterThanOrEqual(0);
		expect(box.y + box.height).toBeLessThanOrEqual(640);
		const buttons = dialog.locator('[data-slot="alert-dialog-footer"] button');
		expect(await buttons.count()).toBeGreaterThanOrEqual(2);
		for (let i = 0; i < (await buttons.count()); i++) {
			const b = (await buttons.nth(i).boundingBox())!;
			expect(b.y, `footer button ${i} top`).toBeGreaterThanOrEqual(0);
			expect(b.y + b.height, `footer button ${i} bottom`).toBeLessThanOrEqual(640);
			expect(b.x + b.width, `footer button ${i} right`).toBeLessThanOrEqual(360);
		}
		// the body between the pinned header and footer is what scrolls when the dialog is taller than the cap
		const body = await dialog.evaluate((el) => {
			const footer = el.querySelector('[data-slot="alert-dialog-footer"]')!;
			const scroller = [...el.children].find(
				(c) => c !== footer && getComputedStyle(c).overflowY === 'auto'
			);
			return {
				dialogOverflow: getComputedStyle(el).overflowY,
				hasScroller: Boolean(scroller)
			};
		});
		expect(box.height).toBeLessThanOrEqual(640 * 0.9 + 1);
		expect(body.hasScroller, 'the body is the scroll container, not the dialog').toBe(true);
		expect(body.dialogOverflow).not.toBe('auto');
		await expect(buttons.first()).toBeFocused();
	});
});

test.describe('People list — negative', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('list 500: error surface', async ({ page }) => {
		await signInAsOperator(page);
		await registerMock({
			method: 'GET',
			path: '/api/v1/search',
			status: 500,
			body: { error: 'internal_error', message: 'search failed' }
		});
		await page.goto('/operator/persons');
		await page.waitForSelector('html[data-hydrated="true"]');
		await page.getByRole('searchbox', { name: /search people/i }).fill('ali');
		await expect(page.locator('[role="alert"]').first()).toBeVisible({ timeout: 5000 });
	});

	test('person detail 404: not-found alert', async ({ page }) => {
		await signInAsOperator(page);
		await registerMocks([
			searchHit({ ...PERSON_AAA, id: UNKNOWN_PERSON_ID }),
			{
				method: 'GET',
				path: `/api/v1/platform/persons/${UNKNOWN_PERSON_ID}`,
				status: 404,
				body: { error: 'not_found', message: 'person not found' }
			},
			{
				method: 'GET',
				path: '/api/v1/platform/tenants',
				status: 200,
				body: { tenants: [], has_more: false }
			}
		]);
		await openPerson(page, /Alice Anderson/);
		await expect(page.locator('[role="alert"]').first()).toBeVisible({ timeout: 5000 });
	});
});

test.describe('People tier guard', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('tenant user without platform.users.view: redirected to /home', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-user' });
		await page.goto('/operator/persons');
		await page.waitForURL(/\/home$/);
	});
});

test.describe('People search after sign-out', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	// What one person searched for is not history for the next person on the same tab (SvelteKit
	// keeps snapshots in sessionStorage, and that outlives a sign-out): Back shows an empty box and
	// asks Go nothing, and the text sits in no storage.
	test('the next person on the tab does not get the last search back, and it is in no storage', async ({
		page
	}) => {
		const SECRET = 'alice.secret';
		await signInAsOperator(page);
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/search',
				status: 200,
				body: {
					persons: [
						{
							id: PERSON_AAA.id,
							email: PERSON_AAA.email,
							first_name: PERSON_AAA.first_name,
							last_name: PERSON_AAA.last_name,
							created_at: PERSON_AAA.created_at
						}
					],
					tenants: [],
					has_partial: false
				}
			},
			{
				method: 'GET',
				path: `/api/v1/platform/persons/${PERSON_AAA.id}`,
				status: 200,
				body: PERSON_AAA
			},
			{
				method: 'GET',
				path: `/api/v1/platform/persons/${PERSON_AAA.id}/memberships`,
				status: 200,
				body: { memberships: [] }
			},
			{
				method: 'GET',
				path: '/api/v1/platform/tenants',
				status: 200,
				body: { tenants: [], has_more: false }
			},
			{ method: 'POST', path: '/api/v1/auth/logout', status: 204 }
		]);
		await page.goto('/operator/persons');
		await page.waitForSelector('html[data-hydrated="true"]');
		await page.getByRole('searchbox', { name: /search people/i }).fill(SECRET);
		await page.getByRole('button', { name: /Alice Anderson/ }).click();
		await expect(page.getByTestId('person-detail')).toBeVisible();

		const inStorage = () =>
			page.evaluate((text) => {
				const hits: string[] = [];
				for (const store of [sessionStorage, localStorage]) {
					for (let i = 0; i < store.length; i++) {
						const k = store.key(i)!;
						if ((store.getItem(k) ?? '').includes(text)) hits.push(k);
					}
				}
				return hits;
			}, SECRET);
		// leaving the page writes its snapshot: the text is not in it
		await page.getByRole('button', { name: 'User menu' }).click();
		await page.getByRole('menuitem', { name: /sign out/i }).click();
		await page.waitForURL(/\/signin/);
		expect(await inStorage()).toEqual([]);

		await signInAsOperator(page);
		const before = (await listMockCalls()).length;
		for (let i = 0; i < 6 && !/\/operator\/persons$/.test(new URL(page.url()).pathname); i++) {
			await page.goBack();
			await page.waitForLoadState('load');
		}
		await page.waitForURL(/\/operator\/persons$/);
		// Back passed through the person page as a fresh document: reload so the list is a real load
		// of its own history entry (a reload is also where SvelteKit puts a stored snapshot back)
		await page.reload();
		await page.waitForSelector('html[data-hydrated="true"]');
		await expect(page.getByRole('searchbox', { name: /search people/i })).toHaveValue('');
		expect(await inStorage()).toEqual([]);
		const after = await listMockCalls();
		expect(after.slice(before).filter((c) => c.path === '/api/v1/search')).toEqual([]);
		expect(after.slice(before).some((c) => c.query.includes(SECRET))).toBe(false);
	});
});
