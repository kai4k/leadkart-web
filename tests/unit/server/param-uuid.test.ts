import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { params } from '../../../src/params.ts';

/** Runs the matcher the way SvelteKit does: a Standard Schema, a result with `issues` when it refuses. */
const match = (id: string): boolean => {
	const result = params.uuid['~standard'].validate(id);
	if (result instanceof Promise) throw new Error('the uuid matcher must be synchronous');
	return result.issues === undefined;
};

describe('the uuid param matcher', () => {
	it.each(['0b2f6c1e-5d3a-4f7b-9c1d-2e8a7b6c5d4f', '0B2F6C1E-5D3A-4F7B-9C1D-2E8A7B6C5D4F'])(
		'accepts a UUID: %s',
		(id) => expect(match(id)).toBe(true)
	);

	it.each([
		'quotations',
		'',
		'123',
		'0b2f6c1e5d3a4f7b9c1d2e8a7b6c5d4f',
		'0b2f6c1e-5d3a-4f7b-9c1d-2e8a7b6c5d4',
		'0b2f6c1e-5d3a-4f7b-9c1d-2e8a7b6c5d4fa',
		'0b2f6c1e-5d3a-4f7b-9c1d-2e8a7b6c5dzz',
		'../etc/passwd'
	])('refuses what is not a UUID: %j', (id) => expect(match(id)).toBe(false));
});

describe('the order and lead routes', () => {
	// A non-UUID id must never reach Go: the matcher leaves it to the app's not-found page. The lists are routes
	// of their own (`/orders/quotations`, `/leads/mine`), so they are matchers, never an `[id]`.
	it('take only a UUID id, and a list name only from its own matcher', () => {
		const route = (...name: string[]) =>
			resolve(import.meta.dirname, '../../../src/routes/(app)', ...name);
		expect(existsSync(route('orders/[kind=orderkind]/[[id=uuid]]/+page.svelte'))).toBe(true);
		expect(existsSync(route('leads/[view=leadview]/[[id=uuid]]/+page.svelte'))).toBe(true);
		expect(existsSync(route('leads/[id=uuid]/+page.ts'))).toBe(true);
		expect(existsSync(route('orders/[id]'))).toBe(false);
		expect(existsSync(route('leads/[id]'))).toBe(false);
	});

	it('the list matchers take their own names only', () => {
		const kind = (v: string) => params.orderkind['~standard'].validate(v);
		const view = (v: string) => params.leadview['~standard'].validate(v);
		expect((kind('quotations') as { issues?: unknown }).issues).toBeUndefined();
		expect(
			(kind('0b2f6c1e-5d3a-4f7b-9c1d-2e8a7b6c5d4f') as { issues?: unknown }).issues
		).toBeDefined();
		expect((view('mine') as { issues?: unknown }).issues).toBeUndefined();
		expect((view('admin') as { issues?: unknown }).issues).toBeDefined();
	});
});

describe('the stock routes', () => {
	// a list name is a matcher of its own, never an `[id]`: a non-UUID id cannot reach Go as a product id
	it('take a UUID id, and a view name only from the view matcher', () => {
		const route = (...name: string[]) =>
			resolve(import.meta.dirname, '../../../src/routes/(app)/inventory', ...name);
		expect(existsSync(route('[view=stockview]/[[id=uuid]]/+page.svelte'))).toBe(true);
		expect(existsSync(route('[id=uuid]/+page.ts'))).toBe(true);
		expect(existsSync(route('[id]'))).toBe(false);
		const view = (v: string) => params.stockview['~standard'].validate(v) as { issues?: unknown };
		for (const ok of ['medicines', 'low', 'expiring', 'held', 'inactive'])
			expect(view(ok).issues, ok).toBeUndefined();
		for (const bad of ['all', '', '0b2f6c1e-5d3a-4f7b-9c1d-2e8a7b6c5d4f', '../x'])
			expect(view(bad).issues, bad).toBeDefined();
	});
});

describe('the dispatch routes', () => {
	// RW2-I9: Dispatch is an AppFrame app like its siblings: `/dispatch/{view}/{id?}`, the old `/dispatch/{id}` a redirect
	it('take a UUID id, and a view name only from the view matcher', () => {
		const route = (...name: string[]) =>
			resolve(import.meta.dirname, '../../../src/routes/(app)/dispatch', ...name);
		expect(existsSync(route('[view=dispatchview]/[[id=uuid]]/+page.svelte'))).toBe(true);
		expect(existsSync(route('[id=uuid]/+page.ts'))).toBe(true);
		expect(existsSync(route('+page.ts'))).toBe(true);
		const view = (v: string) =>
			params.dispatchview['~standard'].validate(v) as { issues?: unknown };
		for (const ok of [
			'all',
			'pending',
			'dispatched',
			'in-transit',
			'delivered',
			'failed',
			'withdrawn'
		])
			expect(view(ok).issues, ok).toBeUndefined();
		for (const bad of ['in_transit', '', '0b2f6c1e-5d3a-4f7b-9c1d-2e8a7b6c5d4f'])
			expect(view(bad).issues, bad).toBeDefined();
	});
});

describe('the approvals routes', () => {
	it('take a UUID id, a box name only from the box matcher and a kind only from the kind matcher', () => {
		const route = (...name: string[]) =>
			resolve(import.meta.dirname, '../../../src/routes/(app)/approvals', ...name);
		expect(existsSync(route('[box=requestbox]/[kind=approvalkind]/[[id=uuid]]/+page.svelte'))).toBe(
			true
		);
		expect(existsSync(route('[id=uuid]/+page.ts'))).toBe(true);
		expect(existsSync(route('[id]'))).toBe(false);
		const box = (v: string) => params.requestbox['~standard'].validate(v) as { issues?: unknown };
		for (const ok of ['mine', 'queue']) expect(box(ok).issues, ok).toBeUndefined();
		for (const bad of ['all', '', '0b2f6c1e-5d3a-4f7b-9c1d-2e8a7b6c5d4f'])
			expect(box(bad).issues, bad).toBeDefined();
		const kind = (v: string) =>
			params.approvalkind['~standard'].validate(v) as { issues?: unknown };
		for (const ok of ['permissions', 'discounts', 'write-offs'])
			expect(kind(ok).issues, ok).toBeUndefined();
		for (const bad of ['write_offs', 'discount', '', '0b2f6c1e-5d3a-4f7b-9c1d-2e8a7b6c5d4f'])
			expect(kind(bad).issues, bad).toBeDefined();
	});
});

describe('the app routes read their matched params one way (RW2-M22)', () => {
	// the matcher types the param (`MatcherParam`), so the page passes the typed `params` prop on: no cast, no
	// re-check, no fallback ladder
	const pages = [
		'leads/[view=leadview]/[[id=uuid]]/+page.svelte',
		'orders/[kind=orderkind]/[[id=uuid]]/+page.svelte',
		'inventory/[view=stockview]/[[id=uuid]]/+page.svelte',
		'dispatch/[view=dispatchview]/[[id=uuid]]/+page.svelte',
		'approvals/[box=requestbox]/[kind=approvalkind]/[[id=uuid]]/+page.svelte'
	];
	it.each(pages)('%s takes its typed params prop', (file) => {
		const source = readFileSync(
			resolve(import.meta.dirname, '../../../src/routes/(app)', file),
			'utf8'
		);
		expect(source).toMatch(/let \{ params \}: PageProps = \$props\(\);/);
		expect(source).not.toMatch(/page\.params/);
		expect(source).not.toMatch(/ as [A-Z]\w*/);
	});

	it('a matcher answers its value typed as the names it admits', () => {
		const view = params.leadview['~standard'].validate('mine') as { value?: unknown };
		expect(view.value).toBe('mine');
	});
});
