/**
 * The Marketplace cart's storage: the ids of the leads a buyer is about to take, per company, in `sessionStorage` (per
 * tab, gone with the tab, never shared). Lead ids only: no name, no place, no price (a business record's id may be kept;
 * everything else is read again). A leaf of utils so the sign-out path (`clearUserBrowserState`) can clear it without
 * importing a feature. Storage can be unavailable (privacy mode): every call then does nothing and the cart is empty.
 */
const PREFIX = 'lk_mkt_cart:';

/** The most leads one checkout takes. */
export const CART_MAX = 50;

const keyOf = (companyId: string): string => PREFIX + companyId;

export function readCart(companyId: string): string[] {
	try {
		const raw = window.sessionStorage.getItem(keyOf(companyId));
		const parsed: unknown = raw === null ? [] : JSON.parse(raw);
		return Array.isArray(parsed)
			? parsed.filter((v): v is string => typeof v === 'string').slice(0, CART_MAX)
			: [];
	} catch {
		return [];
	}
}

export function writeCart(companyId: string, ids: readonly string[]): void {
	try {
		const store = window.sessionStorage;
		if (ids.length === 0) store.removeItem(keyOf(companyId));
		else store.setItem(keyOf(companyId), JSON.stringify(ids.slice(0, CART_MAX)));
	} catch {
		/* best effort: the cart lives in memory for this page */
	}
}

/** Every cart but this company's: a company switch (or another person) starts clean. */
export function dropOtherCarts(companyId: string): void {
	try {
		const store = window.sessionStorage;
		for (const key of Object.keys(store))
			if (key.startsWith(PREFIX) && key !== keyOf(companyId)) store.removeItem(key);
	} catch {
		/* best effort */
	}
}

/** Every cart: sign-out and the end of a person's browser state. */
export function clearCarts(): void {
	try {
		const store = window.sessionStorage;
		for (const key of Object.keys(store)) if (key.startsWith(PREFIX)) store.removeItem(key);
	} catch {
		/* best effort */
	}
}
