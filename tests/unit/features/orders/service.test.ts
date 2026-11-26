import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '#lib/api/errors.ts';
import { loadOrdersPage } from '#lib/features/orders/service.ts';

const page = (n: number) => ({ orders: [{ n }], has_more: false });
const EMPTY = { orders: [], has_more: false };
const invalidCursor = () =>
	ApiError.fromResponse(new Response(null, { status: 400 }), { error: 'invalid_cursor' });

describe('loadOrdersPage: a cursor Go refuses (400 invalid_cursor) sends the list back to page one', () => {
	it('a read that works is returned and nothing restarts', async () => {
		const restart = vi.fn();
		await expect(
			loadOrdersPage(() => Promise.resolve(page(1)), 'c1', restart, EMPTY)
		).resolves.toEqual(page(1));
		expect(restart).not.toHaveBeenCalled();
	});

	it('invalid_cursor on a later page: restart once, and the page that failed adds nothing', async () => {
		const restart = vi.fn();
		const out = await loadOrdersPage(
			() => Promise.reject(invalidCursor()),
			'stale',
			restart,
			EMPTY
		);
		expect(restart).toHaveBeenCalledTimes(1);
		expect(out).toEqual(EMPTY);
	});

	it('invalid_cursor on the first page is a real fault (there is no cursor to blame): thrown, no restart', async () => {
		const restart = vi.fn();
		await expect(
			loadOrdersPage(() => Promise.reject(invalidCursor()), undefined, restart, EMPTY)
		).rejects.toBeInstanceOf(ApiError);
		expect(restart).not.toHaveBeenCalled();
	});

	it('any other failure is thrown unchanged', async () => {
		const restart = vi.fn();
		const boom = new Error('boom');
		await expect(loadOrdersPage(() => Promise.reject(boom), 'c1', restart, EMPTY)).rejects.toBe(
			boom
		);
		expect(restart).not.toHaveBeenCalled();
	});
});
