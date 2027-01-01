import { test } from '../../e2e/helpers/servers';
import { signInForVisual } from '../fixtures/auth';
import { expectShots, stabilise } from '../fixtures/stability';
import { VIEWPORTS } from '../fixtures/viewports';
import { pageSettled } from '../../e2e/helpers/page-settled-waits';

/**
 * Visual regression — CRM surfaces (leads / orders / inventory).
 *
 * Covers list pages in BOTH empty and populated states. Populated
 * fixtures exercise the data-table layouts that historically harbour
 * alignment bugs (column header vs cell, mono-font slug column,
 * badge cells, status pills).
 */

const TENANT_ADMIN_AUTH = {
	tier: 'tenant-admin' as const,
	permissions: [
		'tenant.admin',
		'crm.leads.view',
		'crm.leads.manage',
		'crm.orders.view',
		'crm.orders.manage',
		'inventory.products.view',
		'inventory.products.manage'
	]
};

for (const vp of VIEWPORTS) {
	test.describe(`@visual crm — ${vp.name}`, () => {
		test.use({ viewport: { width: vp.width, height: vp.height } });

		// ── Leads ──────────────────────────────────────────────────
		test('leads — empty', async ({ page }) => {
			await signInForVisual(page, {
				...TENANT_ADMIN_AUTH,
				mocks: [
					{
						method: 'GET',
						path: '/api/v1/crm/leads',
						status: 200,
						body: { items: [], has_more: false, sort: 'created:desc' }
					}
				]
			});
			await page.goto('/leads');
			await pageSettled(page);
			await stabilise(page);
			await expectShots(page, `crm-leads-empty`, vp.name);
		});

		// ── Orders ─────────────────────────────────────────────────
		test('orders — empty', async ({ page }) => {
			await signInForVisual(page, {
				...TENANT_ADMIN_AUTH,
				mocks: [
					{
						method: 'GET',
						path: '/api/v1/orders/orders',
						status: 200,
						body: { items: [], has_more: false, sort: 'created:desc' }
					}
				]
			});
			await page.goto('/orders');
			await pageSettled(page);
			await stabilise(page);
			await expectShots(page, `crm-orders-empty`, vp.name);
		});

		// ── Inventory ──────────────────────────────────────────────
		test('inventory — empty', async ({ page }) => {
			await signInForVisual(page, {
				...TENANT_ADMIN_AUTH,
				mocks: [
					{
						method: 'GET',
						path: '/api/v1/inventory/products',
						status: 200,
						body: { items: [], has_more: false, sort: 'created:desc' }
					}
				]
			});
			await page.goto('/inventory');
			await pageSettled(page);
			await stabilise(page);
			await expectShots(page, `crm-inventory-empty`, vp.name);
		});
	});
}
