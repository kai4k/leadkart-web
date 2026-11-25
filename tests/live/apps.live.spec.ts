import type { Page } from '@playwright/test';
import { SUPERADMIN_STATE, expect, expectClean, test } from './helpers.ts';
import { dockApps, dockNav, hydrated } from './flows.ts';

/**
 * Every app in the Super Admin's dock, opened for real against Go: a heading, no page error, no console error, no 5xx,
 * and 4xx reported per route. The dock is one shape on every app (the owner's rule), here with real data.
 *
 * Known gaps (pages pending rebuild, Go endpoints deferred). Each app that hits one has two tests: one that pins the
 * exact set of 4xx it makes today (it goes red when a NEW call breaks, or when a gap closes), and a `test.fail()`
 * that asks for zero 4xx (it goes red the day the gap is closed, telling us to delete both pins).
 */
type AppUnderTest = {
	key: string;
	label: string;
	href: string;
	/** What the page's h1 reads for the Super Admin. */
	h1: string;
	/** Go answers this app's page makes that are known and expected to fail today. */
	gaps?: readonly string[];
	/** The finding (task-live-report.md) that records those gaps. */
	finding?: string;
};

const APPS: readonly AppUnderTest[] = [
	{ key: 'home', label: 'Home', href: '/dashboard', h1: 'Operator Dashboard' },
	{ key: 'leads', label: 'Leads', href: '/leads', h1: 'Leads' },
	{
		key: 'orders',
		label: 'Orders',
		href: '/orders',
		h1: 'Orders',
		gaps: ['GET /api/v1/orders -> 404'], // Go has no GET /v1/orders yet
		finding: 'F3'
	},
	{
		key: 'stock',
		label: 'Stock',
		href: '/inventory',
		h1: 'Inventory',
		gaps: [
			'GET /api/v1/inventory/categories -> 404',
			'GET /api/v1/inventory/types -> 404',
			'GET /api/v1/inventory/gst-defaults -> 404'
		], // Go has none of the three catalogue lookups yet
		finding: 'F4'
	},
	{ key: 'team', label: 'Team', href: '/settings/users', h1: 'Team' },
	{ key: 'companies', label: 'Companies', href: '/operator/tenants', h1: 'Tenants' },
	{ key: 'people', label: 'People', href: '/operator/persons', h1: 'Platform users' },
	{ key: 'settings', label: 'Settings', href: '/settings/tenant', h1: 'Platform' }
];

/** Where the Orders app's Quotations view lives. Go answers GET /v1/orders/quotations with 405. */
const QUOTATIONS = {
	href: '/orders/quotations',
	gaps: ['GET /api/v1/orders/quotations -> 405']
} as const;

test.use({ storageState: SUPERADMIN_STATE });

const sorted = (xs: readonly string[]) => [...new Set(xs)].sort();

/** The dock's whole shape: its box, and each item's and pebble's box. Pointer parked so no pebble is lifted. */
async function dockShape(page: Page) {
	await page.mouse.move(2, 2);
	await page.waitForTimeout(350);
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
	await page.goto('/dashboard');
	await hydrated(page);
	expect(await dockApps(page)).toEqual(APPS.map((a) => a.key));
	expectClean(diag);
});

test('the dock is one shape on every app', async ({ page, diag }) => {
	await page.goto('/dashboard');
	await hydrated(page);
	const first = await dockShape(page);
	expect(first.pebbles).toBe(APPS.length);
	for (const app of APPS) {
		await dockNav(page).locator(`a[data-app="${app.key}"]`).click();
		await expect(page.getByRole('heading', { level: 1, name: app.h1 })).toBeVisible();
		expect(await dockShape(page), `dock on ${app.label}`).toEqual(first);
	}
	// the 404s of the pending pages are pinned per app below, not here
	expect(diag.api5xx).toEqual([]);
	expect(diag.pageErrors).toEqual([]);
});

for (const app of APPS) {
	test(`${app.label}: opens, h1 shown, no page or console error, no 5xx, 4xx as pinned`, async ({
		page,
		diag
	}) => {
		await page.goto('/dashboard');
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

// F2: there is no quotations page yet. `/orders/quotations` resolves to /orders/[id] with id "quotations", which asks
// Go for that order (405) and shows "Order not found" with no heading. Pinned as it is today.
test('Orders > Quotations: today it is "Order not found" on a 405 from Go, no crash', async ({
	page,
	diag
}) => {
	await page.goto(QUOTATIONS.href);
	await hydrated(page);
	await expect(page.getByRole('alert')).toContainText('Order not found');
	await page.waitForLoadState('networkidle');
	expect(diag.api5xx).toEqual([]);
	expect(diag.pageErrors).toEqual([]);
	expect(sorted(diag.api4xx)).toEqual(sorted(QUOTATIONS.gaps));
});

test('Orders > Quotations: no 4xx at all (expected to fail until Go answers GET /v1/orders/quotations)', async ({
	page,
	diag
}) => {
	test.fail(
		true,
		`F2, known gap: ${QUOTATIONS.gaps[0]} (the route resolves to /orders/[id] "Order not found")`
	);
	await page.goto(QUOTATIONS.href);
	await hydrated(page);
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
	await page.waitForLoadState('networkidle');
	expectClean(diag);
});
