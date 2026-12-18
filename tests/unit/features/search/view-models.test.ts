/**
 * The palette's Pages: the nav entries the caller may open. Several apps name a view alike ("Import inbox" in Purchase,
 * Stock and Payments; "Orders" and "Payments" in their own app and in Purchase): such an entry also says its app, so
 * the list never shows two lines that read the same. A label only one app uses stays as it is.
 */
import { describe, expect, it } from 'vitest';
import { visibleNav } from '#lib/config/nav.ts';
import { pageEntries } from '#lib/features/search/view-models.ts';
import { SUPER_USER } from '../../../support/go-personas.ts';

describe('pageEntries', () => {
	const entries = pageEntries(visibleNav(SUPER_USER).flatMap((s) => s.items));
	const named = (label: string) => entries.filter((e) => e.label === label).map((e) => e.app);

	it('a label several apps use says its app', () => {
		expect(named('Import inbox')).toEqual(['Leads', 'Payments', 'Stock', 'Purchase']);
		expect(named('Orders').sort()).toEqual(['Orders', 'Purchase']);
		expect(named('Payments').sort()).toEqual(['Payments', 'Purchase']);
	});

	it('a label one entry has stays plain', () => {
		expect(entries.find((e) => e.label === 'Suppliers')?.app).toBeUndefined();
	});

	it('every line reads differently', () => {
		const lines = entries.map((e) => `${e.label}|${e.app ?? ''}`);
		expect(new Set(lines).size).toBe(lines.length);
	});
});
