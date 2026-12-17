/**
 * The New menu offers every create a person may use (W3 lists plan 2 Task 9): each `nav.ts` create entry lands on
 * its app's list with `?new=1` and is offered by exactly the rule the app's own create button checks.
 */
import { describe, expect, it } from 'vitest';
import { APPS, visibleCreates } from '#lib/config/nav.ts';
import { ACTION, P } from '#lib/features/auth/permissions.ts';
import { SECTION_VIEWS } from '#lib/features/purchase/components/sections.ts';
import { caps, OWNER, SALES_EXECUTIVE } from '../../support/go-personas.ts';

/** Each entry and the permissions its app's create button checks (the app's own source of the rule). */
const BUTTON_RULE: Readonly<Record<string, readonly string[]>> = {
	'/leads/all?new=1': ACTION.leadManage,
	'/orders/quotations?new=1': ACTION.quotationManage,
	'/payments/post-dated?new=1': [P.ordersPaymentsRecord],
	'/inventory/medicines?new=1': ACTION.catalogManage,
	'/purchase/orders?new=1': [SECTION_VIEWS.orders.create!.permission],
	'/purchase/suppliers?new=1': [SECTION_VIEWS.suppliers.create!.permission],
	'/purchase/bills?new=1': [SECTION_VIEWS.bills.create!.permission],
	'/purchase/receipts?new=1': [SECTION_VIEWS.receipts.create!.permission]
};

const entries = APPS.flatMap((a) => (a.create ?? []).map((c) => ({ ...c, app: a.key })));

describe('the New menu', () => {
	it('visibleCreates: a sales rep sees New lead', () => {
		expect(visibleCreates(SALES_EXECUTIVE).map((c) => c.label)).toContain('New lead');
	});

	it('an owner sees every company create', () => {
		const labels = visibleCreates(OWNER).map((c) => c.label);
		for (const label of [
			'New lead',
			'New quotation',
			'Record cheque',
			'Add medicine',
			'New purchase order',
			'New supplier',
			'Enter bill',
			'Book goods in'
		])
			expect(labels).toContain(label);
	});

	it.each(Object.entries(BUTTON_RULE))(
		"each create entry's access equals its app button's check: %s",
		(href, rule) => {
			const entry = entries.find((e) => e.href === href);
			expect(entry, href).toBeDefined();
			expect(entry!.access).toEqual({ kind: 'any', permissions: [...rule] });
			// the rule alone offers it; nothing offers it without the rule
			expect(visibleCreates(caps([...rule])).some((c) => c.href === href)).toBe(true);
			expect(visibleCreates(caps([])).some((c) => c.href === href)).toBe(false);
		}
	);

	it('every ?new=1 entry is in the table (a new create names its button rule)', () => {
		const newOnes = entries.filter((e) => e.href.endsWith('?new=1')).map((e) => e.href);
		expect(newOnes.sort()).toEqual(Object.keys(BUTTON_RULE).sort());
	});
});
