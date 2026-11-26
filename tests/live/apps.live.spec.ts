import type { Page } from '@playwright/test';
import { expect, expectClean, signedInAsSuperAdmin, test } from './helpers.ts';
import { dockApps, dockNav, hydrated } from './flows.ts';

/**
 * Every app in the Super Admin's dock, opened for real against Go: a heading, no page error, no console error, no 5xx,
 * and 4xx reported per route. The dock is one shape on every app (the owner's rule), here with real data.
 *
 * Known gaps (pages pending rebuild, Go endpoints deferred). An app that hits one lists the exact 4xx it makes today in
 * `gaps` and has two tests: one that pins that exact set (it goes red when a NEW call breaks, or when a gap closes),
 * and a `test.fail()` that asks for zero 4xx (it goes red the day the gap is closed, telling us to delete both pins).
 * Every app is clean today (Go answers the Orders and Stock lookups now), so none lists any.
 */
type AppUnderTest = {
	key: string;
	label: string;
	href: string;
	/** What the page's h1 reads for the Super Admin. */
	h1: string | RegExp;
	/** Go answers this app's page makes that are known and expected to fail today. */
	gaps?: readonly string[];
	/** The finding (task-live-report.md) that records those gaps. */
	finding?: string;
};

const APPS: readonly AppUnderTest[] = [
	// Home's h1 is the greeting ("Hello, Asha" until the clock is read, then "Good morning, Asha")
	{
		key: 'home',
		label: 'Home',
		href: '/home',
		h1: /^(Hello|Good (morning|afternoon|evening)), /
	},
	{ key: 'leads', label: 'Leads', href: '/leads', h1: 'Leads' },
	{ key: 'orders', label: 'Orders', href: '/orders', h1: 'Orders' },
	{ key: 'stock', label: 'Stock', href: '/inventory', h1: 'Inventory' },
	{ key: 'team', label: 'Team', href: '/settings/users', h1: 'Team' },
	{ key: 'companies', label: 'Companies', href: '/operator/tenants', h1: 'Tenants' },
	{ key: 'people', label: 'People', href: '/operator/persons', h1: 'Platform users' },
	{ key: 'settings', label: 'Settings', href: '/settings/tenant', h1: 'Platform' }
];

/** Where the Orders app's Quotations view will live. Go answers GET /v1/orders/quotations (200, a list); the page is pending. */
const QUOTATIONS = { href: '/orders/quotations' } as const;

signedInAsSuperAdmin(import.meta.filename);

const sorted = (xs: readonly string[]) => [...new Set(xs)].sort();

/**
 * The dock's whole shape: its box, and each item's and pebble's box. Pointer parked so no pebble is lifted, and the
 * shape is read until two reads in a row agree (the dock may still be settling after a navigation: no fixed wait).
 */
async function dockShape(page: Page) {
	await page.mouse.move(2, 2);
	let last = '';
	await expect
		.poll(async () => {
			const now = JSON.stringify(await readDock(page));
			const settled = now === last;
			last = now;
			return settled;
		})
		.toBe(true);
	return readDock(page);
}

function readDock(page: Page) {
	return dockNav(page).evaluate((nav) => {
		const r = (e: Element | null) => {
			const b = e?.getBoundingClientRect();
			return b ? [b.x, b.y, b.width, b.height].map((n) => Math.round(n * 100) / 100) : null;
		};
		const items = [...nav.querySelectorAll('a[data-app]')];
		return {
			nav: r(nav),
			pebbles: items.filter((i) => i.querySelector('[data-app-pebble]')).length,
			items: items.map((i) => ({
				app: (i as HTMLElement).dataset.app,
				item: r(i),
				pebble: r(i.querySelector('[data-app-pebble]'))
			}))
		};
	});
}

test('the dock lists exactly the apps this suite knows', async ({ page, diag }) => {
	await page.goto('/home');
	await hydrated(page);
	expect(await dockApps(page)).toEqual(APPS.map((a) => a.key));
	expectClean(diag);
});

test('the dock is one shape on every app', async ({ page, diag }) => {
	await page.goto('/home');
	await hydrated(page);
	const first = await dockShape(page);
	expect(first.pebbles).toBe(APPS.length);
	for (const app of APPS) {
		await dockNav(page).locator(`a[data-app="${app.key}"]`).click();
		await expect(page.getByRole('heading', { level: 1, name: app.h1 })).toBeVisible();
		expect(await dockShape(page), `dock on ${app.label}`).toEqual(first);
	}
	// any 4xx of an app (none today) is pinned per app below, not here
	expect(diag.api5xx).toEqual([]);
	expect(diag.pageErrors).toEqual([]);
});

for (const app of APPS) {
	test(`${app.label}: opens, h1 shown, no page or console error, no 5xx, 4xx as pinned`, async ({
		page,
		diag
	}) => {
		await page.goto('/home');
		await hydrated(page);
		await dockNav(page).locator(`a[data-app="${app.key}"]`).click();
		await expect(page.getByRole('heading', { level: 1, name: app.h1 })).toBeVisible();
		await page.waitForLoadState('networkidle');
		expectClean(diag, { allow4xx: app.gaps ?? [] });
		// exactly the known 4xx: a new one is a regression, a missing one means the gap closed
		expect(sorted(diag.api4xx)).toEqual(sorted(app.gaps ?? []));
	});

	if (app.gaps) {
		test(`${app.label}: no 4xx at all (expected to fail until Go ships ${app.gaps.length} endpoint(s))`, async ({
			page,
			diag
		}) => {
			test.fail(true, `${app.finding}, known gap (page pending rebuild): ${app.gaps!.join(', ')}`);
			await page.goto(app.href);
			await hydrated(page);
			await expect(page.getByRole('heading', { level: 1, name: app.h1 })).toBeVisible();
			await page.waitForLoadState('networkidle');
			expectClean(diag);
		});
	}
}

// F2: there is no quotations page yet. The order detail route only takes a UUID (`[id=uuid]`), so `/orders/quotations`
// matches no detail route: the `(app)/[...missing]` catch-all answers 404 inside the app shell, and "quotations" never
// reaches Go as an order id. Pinned as it is today. The shell now loads as on any signed-in page, so the page may make
// its own calls; none of them may name "quotations".
test('Orders > Quotations: today it is the app 404 page (not an order id), no order call for it, no crash', async ({
	page,
	diag
}) => {
	const apiCalls: string[] = [];
	page.on('request', (r) => {
		if (new URL(r.url()).pathname.startsWith('/api/')) apiCalls.push(r.url());
	});
	const response = await page.goto(QUOTATIONS.href);
	expect(response?.status()).toBe(404);
	await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
	await page.waitForLoadState('networkidle');
	expect(apiCalls.filter((url) => url.includes('quotations'))).toEqual([]);
	expectClean(diag);
	expect(diag.api4xx).toEqual([]);
});

test('Orders > Quotations: a page of its own (expected to fail until the quotations page is built)', async ({
	page,
	diag
}) => {
	test.fail(
		true,
		'F2: page pending. /orders/quotations matches no route and answers the app 404 page, not a quotations page'
	);
	await page.goto(QUOTATIONS.href);
	await hydrated(page);
	await expect(page.getByRole('heading', { level: 1 })).not.toHaveText('Page not found');
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
	await page.waitForLoadState('networkidle');
	expectClean(diag);
});
