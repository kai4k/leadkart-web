/** The account entries' one table: which entries a person sees (Switch company needs two or more companies). */
import { describe, expect, it } from 'vitest';
import { ACCOUNT_ENTRIES, visibleAccountEntries } from '#lib/layouts/account-entries.ts';
import { caps, companies } from '../../support/go-personas.ts';

const keys = (n: number | null) =>
	visibleAccountEntries(n === null ? null : caps([], { companies: companies(n) })).map(
		(e) => e.key
	);

describe('visibleAccountEntries', () => {
	it('switch company shows only for two or more companies', () => {
		expect(keys(null)).not.toContain('switchCompany');
		expect(keys(0)).not.toContain('switchCompany');
		expect(keys(1)).not.toContain('switchCompany');
		expect(keys(2)).toContain('switchCompany');
	});

	it('switch company sits right after account, and nothing else is dropped', () => {
		expect(keys(2)).toEqual(['account', 'switchCompany', 'lookAndFeel', 'signOut']);
		expect(keys(1)).toEqual(ACCOUNT_ENTRIES.map((e) => e.key).filter((k) => k !== 'switchCompany'));
	});
});
