/** The account entries' one table: which entries a person sees (Switch company needs two or more companies). */
import { describe, expect, it } from 'vitest';
import { ACCOUNT_ENTRIES, visibleAccountEntries } from '#lib/layouts/account-entries.ts';
import { ImpersonationContextDto } from '#lib/api/generated/index.ts';
import { caps, companies } from '../../support/go-personas.ts';
import { fake } from '../../support/fake/vitest.ts';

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

	it('switch company is not offered while an impersonation session is held (Go refuses the switch to the session)', () => {
		const impersonating = caps([], {
			companies: companies(2),
			impersonation: fake(ImpersonationContextDto, { tenant_display_name: 'Beta Meds' })
		});
		expect(visibleAccountEntries(impersonating).map((e) => e.key)).not.toContain('switchCompany');
	});

	it('switch company sits right after account, and nothing else is dropped', () => {
		expect(keys(2)).toEqual(['account', 'switchCompany', 'lookAndFeel', 'signOut']);
		// Contact support is hidden here: the unit env configures no support channel (support-channel.test.ts covers it)
		expect(keys(1)).toEqual(
			ACCOUNT_ENTRIES.map((e) => e.key).filter(
				(k) => k !== 'switchCompany' && k !== 'contactSupport'
			)
		);
	});
});
