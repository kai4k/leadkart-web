import { existsSync } from 'node:fs';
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

describe('the stock routes', () => {
	// a list name is a matcher of its own, never an `[id]`: a non-UUID id cannot reach Go as a product id
	it('take a UUID id, and a view name only from the view matcher', () => {
		const route = (...name: string[]) =>
			resolve(import.meta.dirname, '../../../src/routes/(app)/inventory', ...name);
		expect(existsSync(route('[view=stockview]/[[id=uuid]]/+page.svelte'))).toBe(true);
		expect(existsSync(route('[id=uuid]/+page.ts'))).toBe(true);
		expect(existsSync(route('[id]'))).toBe(false);
		const view = (v: string) => params.stockview['~standard'].validate(v) as { issues?: unknown };
		for (const ok of ['medicines', 'low', 'expiring', 'inactive'])
			expect(view(ok).issues, ok).toBeUndefined();
		for (const bad of ['all', '', '0b2f6c1e-5d3a-4f7b-9c1d-2e8a7b6c5d4f', '../x'])
			expect(view(bad).issues, bad).toBeDefined();
	});
});

describe('the permission request routes', () => {
	it('take a UUID id, and a box name only from the box matcher', () => {
		const route = (...name: string[]) =>
			resolve(import.meta.dirname, '../../../src/routes/(app)/permission-requests', ...name);
		expect(existsSync(route('[box=requestbox]/[[id=uuid]]/+page.svelte'))).toBe(true);
		expect(existsSync(route('[id=uuid]/+page.ts'))).toBe(true);
		expect(existsSync(route('[id]'))).toBe(false);
		const box = (v: string) => params.requestbox['~standard'].validate(v) as { issues?: unknown };
		for (const ok of ['mine', 'queue']) expect(box(ok).issues, ok).toBeUndefined();
		for (const bad of ['all', '', '0b2f6c1e-5d3a-4f7b-9c1d-2e8a7b6c5d4f'])
			expect(box(bad).issues, bad).toBeDefined();
	});
});

describe('the order detail route', () => {
	// A non-UUID id (/orders/quotations) must never reach Go: the matcher leaves it to the app's not-found page.
	it('takes only a UUID id', () => {
		const route = (name: string) =>
			resolve(import.meta.dirname, '../../../src/routes/(app)/orders', name);
		expect(existsSync(route('[id=uuid]/+page.svelte'))).toBe(true);
		expect(existsSync(route('[id]'))).toBe(false);
	});
});
