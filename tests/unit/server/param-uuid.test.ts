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

describe('the order detail route', () => {
	// A non-UUID id (/orders/quotations) must never reach Go: the matcher leaves it to the app's not-found page.
	it('takes only a UUID id', () => {
		const route = (name: string) =>
			resolve(import.meta.dirname, '../../../src/routes/(app)/orders', name);
		expect(existsSync(route('[id=uuid]/+page.svelte'))).toBe(true);
		expect(existsSync(route('[id]'))).toBe(false);
	});
});
