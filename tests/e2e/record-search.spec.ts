import { RecordSearchResponse } from '../../src/lib/api/generated/openapi-zod';
import { fake } from '../support/fake/playwright.ts';
import { expect, test } from './helpers/test';
import { registerMock, resetMock } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';

const ID = '019f3000-0000-7000-8000-000000000001';

// The test stops at the address the hit opens; the order screen's own reads have their specs.
test.use({
	unanswered: ['GET /api/v1/orders/orders', `GET /api/v1/orders/orders/${ID}`]
});

test('Cmd+K finds a record by keyboard and opens it', async ({ page }) => {
	await resetMock();
	await signInAsTier(page, { tier: 'tenant-user', permissions: ['orders.orders.read'] });
	await registerMock({
		method: 'GET',
		path: '/api/v1/search/records',
		status: 200,
		body: fake(RecordSearchResponse, {
			groups: [
				{ kind: 'orders', hits: [{ id: ID, title: 'ORD/25-26/0007', subtitle: 'Acme Medicals' }] }
			],
			has_partial: false
		})
	});
	await page.goto('/home');
	await expect(page.locator('button[aria-label="Search ⌘K"]')).toBeVisible();
	const dialog = page.getByRole('dialog');
	await expect(async () => {
		await page.keyboard.press('ControlOrMeta+k');
		await expect(dialog).toBeVisible({ timeout: 1000 });
	}).toPass();
	await dialog.getByRole('combobox', { name: 'Search' }).fill('ORD/25');
	await expect(dialog.getByRole('option', { name: /ORD\/25-26\/0007/ })).toBeVisible();
	await page.keyboard.press('Enter');
	await expect(page).toHaveURL(new RegExp(`/orders/orders/${ID}$`));
});
