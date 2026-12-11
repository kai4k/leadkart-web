/**
 * Where a workbook import's Done sends a person on: the owning app's Import inbox and Complete your data, both through
 * `resolve()` on their routes (the inbox through `INBOX_PATHS`), so a base path or a moved route reaches them too.
 */
import { describe, expect, it, vi } from 'vitest';
vi.mock('$app/paths', async () => {
	const { fillRoute } = await import('../../helpers/kit-resolve.ts');
	return {
		resolve: (route: string, params?: Record<string, string | undefined>) =>
			`/base${fillRoute(route, params)}`
	};
});
import { COMPLETE_YOUR_DATA, WORKBOOK_PAGES } from '#lib/features/imports/workbook/pages.ts';

describe('the workbook pages link through resolve()', () => {
	it.each([
		['suppliers', '/base/purchase/import-inbox'],
		['products', '/base/inventory/import-inbox'],
		['batches', '/base/inventory/import-inbox'],
		['customer_accounts', '/base/payments/import-inbox'],
		['opening_bills', '/base/payments/import-inbox']
	] as const)('%s: its app Import inbox', (key, inbox) => {
		expect(WORKBOOK_PAGES[key].inbox).toBe(inbox);
	});

	it('Complete your data', () => {
		expect(COMPLETE_YOUR_DATA).toBe('/base/home/complete-your-data');
	});
});
