/**
 * The cart: lead ids a buyer picked on the storefront, kept per company in this tab (`marketplace-cart-storage`), so a
 * reload keeps it and another company, or another sign-in, never sees it. At most `CART_MAX`. It holds ids only: what a
 * line shows is read again from the lead. Read from storage after mount (the server renders no cart), written on every change.
 */
import {
	CART_MAX,
	dropOtherCarts,
	readCart,
	writeCart
} from '#lib/utils/marketplace-cart-storage.ts';

export interface Cart {
	readonly ids: readonly string[];
	readonly count: number;
	readonly full: boolean;
	has(id: string): boolean;
	/** Adds what fits; returns how many were added and how many did not fit. */
	add(ids: readonly string[]): { added: number; left: number };
	remove(id: string): void;
	/** Keeps only these (what a checkout left for the buyer to fix). */
	keepOnly(ids: readonly string[]): void;
	clear(): void;
}

export function createCart(getCompanyId: () => string): Cart {
	let ids = $state<string[]>([]);

	// the cart of this company, once the page is in the browser; every other company's cart goes
	$effect(() => {
		const company = getCompanyId();
		if (!company) return;
		dropOtherCarts(company);
		ids = readCart(company);
	});

	const set = (next: string[]) => {
		ids = next;
		const company = getCompanyId();
		if (company) writeCart(company, next);
	};

	return {
		get ids() {
			return ids;
		},
		get count() {
			return ids.length;
		},
		get full() {
			return ids.length >= CART_MAX;
		},
		has: (id) => ids.includes(id),
		add(incoming) {
			const fresh = incoming.filter((id, i) => !ids.includes(id) && incoming.indexOf(id) === i);
			const room = Math.max(CART_MAX - ids.length, 0);
			const taken = fresh.slice(0, room);
			if (taken.length > 0) set([...ids, ...taken]);
			return { added: taken.length, left: fresh.length - taken.length };
		},
		// a checkout answered after its screen was left removes through this cart, whose list may be behind what the
		// cart now on screen wrote: only the removed id is taken out of storage
		remove(id) {
			ids = ids.filter((x) => x !== id);
			const company = getCompanyId();
			if (company)
				writeCart(
					company,
					readCart(company).filter((x) => x !== id)
				);
		},
		keepOnly: (keep) => set(ids.filter((x) => keep.includes(x))),
		clear: () => set([])
	};
}
