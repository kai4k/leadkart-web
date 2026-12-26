/**
 * Each host app's section nav (Stock, Payments, Purchase) as its list and its Import inbox page show it: the app's own
 * views for a caller who may read the app, then the Import inbox for one who may import its kinds. Inside a company's
 * scope (an operator, X-Tenant-Id) the inbox is never offered: Go refuses its writes there, and the guard refuses the
 * page, so a link to it would only bounce.
 */
import { describe, expect, it } from 'vitest';
import { P } from '#lib/features/auth/permissions.ts';
import { stockViews } from '#lib/features/inventory/views.ts';
import { paymentViews } from '#lib/features/payments/views.ts';
import { purchaseViews } from '#lib/features/purchase/views.ts';
import { persona } from '../../../support/go-personas.ts';

const labels = (items: Array<{ label: string }>) => items.map((i) => i.label);

describe.each([
	['Stock', stockViews, P.inventoryCatalogRead, P.inventoryCatalogImport, 'Medicines'],
	['Payments', paymentViews, P.ordersPaymentsRead, P.ordersCustomersImport, 'Due'],
	['Purchase', purchaseViews, P.purchaseSuppliersRead, P.purchaseSuppliersImport, 'Suppliers']
] as const)('%s section nav', (_app, views, read, imports, firstView) => {
	it('lists the views, then the Import inbox for a caller who may import', () => {
		const items = labels(views(persona({ grants: [read, imports], rank: 10 })));
		expect(items).toContain(firstView);
		expect(items.at(-1)).toBe('Import inbox');
	});

	it('inside a company scope offers no Import inbox', () => {
		expect(labels(views(persona({ grants: [read, imports], rank: 10 }), true))).not.toContain(
			'Import inbox'
		);
	});

	it('a caller who may import but not read the app sees the inbox only', () => {
		expect(labels(views(persona({ grants: [imports], rank: 10 })))).toEqual(['Import inbox']);
	});
});
