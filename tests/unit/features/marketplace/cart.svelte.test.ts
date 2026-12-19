import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { flushSync } from 'svelte';
import { createCart } from '#lib/features/marketplace/cart.svelte.ts';
import { CART_MAX, clearCarts, readCart } from '#lib/utils/marketplace-cart-storage.ts';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
let stop: (() => void) | undefined;
let company = 'co-1';

function cart() {
	let c!: ReturnType<typeof createCart>;
	stop = $effect.root(() => {
		c = createCart(() => company);
	});
	flushSync();
	return c;
}

beforeEach(() => {
	window.sessionStorage.clear();
	company = 'co-1';
});
afterEach(() => stop?.());

describe('the cart', () => {
	it('keeps lead ids only, once each', () => {
		const c = cart();
		expect(c.add([id(1), id(2), id(1)])).toEqual({ added: 2, left: 0 });
		expect(c.ids).toEqual([id(1), id(2)]);
		expect(window.sessionStorage.getItem('lk_mkt_cart:co-1')).toBe(JSON.stringify([id(1), id(2)]));
	});

	it('caps at 50 and says how many did not fit', () => {
		const c = cart();
		const many = Array.from({ length: CART_MAX + 3 }, (_, i) => id(i));
		expect(c.add(many)).toEqual({ added: CART_MAX, left: 3 });
		expect(c.full).toBe(true);
		expect(c.add([id(900)])).toEqual({ added: 0, left: 1 });
	});

	it('survives a reload', () => {
		cart().add([id(1)]);
		stop?.();
		expect(cart().ids).toEqual([id(1)]);
	});

	it('another company never sees this cart, and its own is dropped', () => {
		cart().add([id(1)]);
		stop?.();
		company = 'co-2';
		const other = cart();
		expect(other.ids).toEqual([]);
		expect(readCart('co-1')).toEqual([]);
	});

	// a checkout answered after Browse was left removes through the old instance, whose list is behind
	it('a removal by a cart that was left keeps what the cart on screen added since', () => {
		const old = cart();
		old.add([id(1), id(2)]);
		const stopOld = stop!;
		const current = cart();
		current.add([id(3)]);
		old.remove(id(1));
		expect(readCart('co-1')).toEqual([id(2), id(3)]);
		stopOld();
	});

	it('keeps only what a checkout left, and clears on sign-out', () => {
		const c = cart();
		c.add([id(1), id(2), id(3)]);
		c.keepOnly([id(2)]);
		expect(c.ids).toEqual([id(2)]);
		clearCarts();
		expect(readCart('co-1')).toEqual([]);
	});
});
