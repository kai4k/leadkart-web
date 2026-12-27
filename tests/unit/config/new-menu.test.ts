/**
 * The New menu offers every create a person may use (W3 lists plan 2 Task 9): each `nav.ts` create entry lands on
 * its app's list with `?new=1` and is offered by exactly the rule the app's own create button checks.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { APPS, routeForPath, visibleCreates } from '#lib/config/nav.ts';
import { ACTION, P } from '#lib/features/auth/permissions.ts';
import { ImpersonationContextDto } from '#lib/api/generated/index.ts';
import { SECTION_VIEWS } from '#lib/features/purchase/components/sections.ts';
import { fake } from '../../support/fake/vitest.ts';
import { caps, OWNER, SALES_EXECUTIVE } from '../../support/go-personas.ts';

/**
 * Each entry and the permissions its app's create button checks, read from the app itself: the rule its create
 * button shows under (`{#if canX}`), which is also the rule `createNewParam` opens the sheet under.
 */
const APP_FILE: Readonly<Record<string, string>> = {
	'/leads/all?new=1': 'src/lib/features/leads/components/LeadsApp.svelte',
	'/orders/quotations?new=1': 'src/lib/features/orders/components/OrdersApp.svelte',
	'/payments/post-dated?new=1': 'src/lib/features/payments/components/PaymentsApp.svelte',
	'/payments/customers?new=1': 'src/lib/features/payments/components/PaymentsApp.svelte',
	'/inventory/medicines?new=1': 'src/lib/features/inventory/components/StockApp.svelte'
};

/** `...ACTION.x` or `P.y` (comma-separated), as the app's source spells its `session.canAny(...)`. */
function resolveRule(expr: string): string[] {
	return expr.split(',').flatMap((part) => {
		const action = /^\s*\.\.\.ACTION\.(\w+)\s*$/.exec(part);
		if (action) return [...ACTION[action[1] as keyof typeof ACTION]];
		const perm = /^\s*P\.(\w+)\s*$/.exec(part);
		if (perm) return [P[perm[1] as keyof typeof P]];
		throw new Error(`unreadable rule part: ${part}`);
	});
}

function appButtonRule(file: string): string[] {
	const src = readFileSync(file, 'utf8');
	const may = /createNewParam\(\s*\(\) => \(\w+ = true\),\s*\(\) => (\w+)\s*\)/.exec(src)?.[1];
	expect(may, `${file}: createNewParam opens under the button's own rule`).toBeDefined();
	// the create button shows under the same rule
	expect(src, `${file}: the create button is gated by ${may}`).toMatch(
		new RegExp(`\\{#if ${may}\\b`)
	);
	const expr = new RegExp(`const ${may} = \\$derived\\(session\\.canAny\\(([^)]*)\\)\\)`).exec(
		src
	)?.[1];
	expect(expr, `${file}: ${may} reads session.canAny`).toBeDefined();
	return resolveRule(expr!);
}

const BUTTON_RULE: Readonly<Record<string, readonly string[]>> = {
	...Object.fromEntries(
		Object.entries(APP_FILE).map(([href, file]) => [href, appButtonRule(file)])
	),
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

	it('offers an impersonation session no Buy leads: Go refuses it the purchase', () => {
		const labels = (held: typeof OWNER) => visibleCreates(held).map((c) => c.label);
		const impersonating = { ...OWNER, impersonation: fake(ImpersonationContextDto) };
		expect(labels(OWNER)).toContain('Buy leads');
		expect(labels(impersonating)).not.toContain('Buy leads');
		expect(labels(impersonating)).toContain('New lead');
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
			// the rule and the landing list's own access offer it; nothing offers it without the rule
			const landing = routeForPath(href.split('?')[0]!)!;
			const read = (
				landing.access.kind === 'authenticated' ? [] : landing.access.permissions
			).filter((p) => !rule.includes(p));
			expect(visibleCreates(caps([...rule, ...read])).some((c) => c.href === href)).toBe(true);
			expect(visibleCreates(caps([...read])).some((c) => c.href === href)).toBe(false);
		}
	);

	it('a create whose list the person cannot open is not offered (manage without read)', () => {
		const offered = visibleCreates(caps(['crm.leads.manage'])).map((c) => c.label);
		expect(offered).not.toContain('New lead');
		expect(
			visibleCreates(caps(['crm.leads.manage', 'crm.leads.read'])).map((c) => c.label)
		).toContain('New lead');
	});

	it('every ?new=1 entry is in the table (a new create names its button rule)', () => {
		const newOnes = entries.filter((e) => e.href.endsWith('?new=1')).map((e) => e.href);
		expect(newOnes.sort()).toEqual(Object.keys(BUTTON_RULE).sort());
	});
});
