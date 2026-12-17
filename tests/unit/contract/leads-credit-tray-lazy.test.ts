import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * The Leads list's first load (`/leads/all`, the size policy's largest key route) carries none of the Payments
 * credit tray: the tray (with the orders credit query and its sheet loader) arrives with an open lead, through the
 * payments barrel's loader, and only for a caller who may read payments (review prodweb-A-rest I1, size headroom).
 */
const read = (f: string) => readFileSync(f, 'utf8');
const PAGE = 'src/routes/(app)/leads/[view=leadview]/[[id=uuid]]/+page.svelte';
const BARREL = 'src/lib/features/payments/index.ts';

describe('the credit tray is not on the Leads list first load', () => {
	it('the payments barrel offers the tray only as a loader (no static component export)', () => {
		const barrel = read(BARREL);
		expect(barrel).not.toMatch(/export\s*\{\s*default\s+as/);
		expect(barrel).toMatch(
			/export const loadCustomerAccountTray = \(\) => import\('\.\/components\/CustomerAccountTray\.svelte'\)/
		);
	});

	it('the Leads page loads it through LazyPage, for a payments reader only', () => {
		const page = read(PAGE);
		expect(page).not.toMatch(/import\s*\{[^}]*\bCustomerAccountTray\b/);
		expect(page).toMatch(/session\.canAny\(P\.ordersPaymentsRead\)/);
		expect(page).toMatch(/<LazyPage load=\{loadCustomerAccountTray\}/);
	});
});
