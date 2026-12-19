import { describe, expect, it } from 'vitest';
import { P } from '#lib/features/auth/permissions.ts';
import { firstMarketPath } from '#lib/features/marketplace/views.ts';

const holding =
	(...held: string[]) =>
	(...wanted: string[]) =>
		wanted.some((p) => held.includes(p));

describe('firstMarketPath', () => {
	it('opens the storefront for a buyer', () => {
		expect(firstMarketPath(holding(P.marketplaceLeadsBrowse, P.marketplaceWalletRead))).toBe(
			'/marketplace/browse'
		);
	});
	it('opens the first view the caller may read, never a view that would refuse', () => {
		expect(firstMarketPath(holding(P.marketplaceWalletRead))).toBe('/marketplace/wallet');
		expect(firstMarketPath(holding(P.marketplacePurchasesRead, P.marketplaceWalletRead))).toBe(
			'/marketplace/purchases'
		);
	});
	it('falls back to home when nothing opens', () => {
		expect(firstMarketPath(holding())).toBe('/home');
	});
});
