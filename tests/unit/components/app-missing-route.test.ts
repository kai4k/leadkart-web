import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * An unknown signed-in path must answer inside the app shell. Without a catch-all under `(app)` it matched no route and the
 * ROOT `+error.svelte` answered: a 404 with no dock or tab bar, a dead end. The catch-all sits behind the `(app)` guard and
 * throws 404, so `(app)/+error.svelte` renders it in the shell.
 */
describe('(app)/[...missing]', () => {
	it('exists, so unknown paths under the signed-in group reach the (app) error page', () => {
		expect(existsSync('src/routes/(app)/[...missing]/+page.ts')).toBe(true);
	});

	it('answers 404 whatever the path', async () => {
		const { load } = await import('../../../src/routes/(app)/[...missing]/+page.ts');
		expect.assertions(2);
		try {
			// @ts-expect-error a partial event: load reads only params
			await load({ params: { missing: 'orders/quotations' } });
		} catch (err) {
			expect(err).toMatchObject({ status: 404 });
			expect((err as { body: { message: string } }).body.message).toBe('Not Found');
		}
	});
});
