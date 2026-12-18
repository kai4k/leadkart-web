import { describe, expect, it } from 'vitest';
import { can } from '#lib/features/auth/capabilities.ts';
import { P } from '#lib/features/auth/permissions.ts';
import { persona } from '../../../support/go-personas.ts';

/** Go answers 403 to every crm / orders / inventory READ made in another tenant by a non-super operator. */
describe('can() in tenant context', () => {
	const operator = persona({ isPlatform: true, grants: [P.platformTenantsView, P.crmLeadsRead] });

	it('a non-super operator holding crm.leads.read has it at home but not inside a tenant', () => {
		expect(can(operator, P.crmLeadsRead, false)).toBe(true);
		expect(can(operator, P.crmLeadsRead, true)).toBe(false);
	});

	it('what they hold at platform level still works inside a tenant', () => {
		expect(can(operator, P.platformTenantsView, true)).toBe(true);
		// The projected identity.* equivalent is Go's own-tenant answer: not usable under the header.
		expect(can(operator, P.identityTenantsView, false)).toBe(true);
		expect(can(operator, P.identityTenantsView, true)).toBe(false);
	});

	it('a super user keeps the reads inside a tenant, but never the writes', () => {
		const sup = persona({ isPlatform: true, isSuperUser: true });
		expect(can(sup, P.crmLeadsRead, true)).toBe(true);
		expect(can(sup, P.crmLeadsManage, true)).toBe(false);
	});
});

describe('the marketplace names (tenant plane)', () => {
	it('marketplace names are tenant-plane, not platform: a non-super operator reads none in a scope', () => {
		const op = persona({
			isPlatform: true,
			grants: [P.marketplaceWalletRead, P.marketplaceLeadsBrowse]
		});
		expect(can(op, P.marketplaceWalletRead, false)).toBe(true);
		expect(can(op, P.marketplaceWalletRead, true)).toBe(false);
		expect(can(op, P.marketplaceLeadsBrowse, true)).toBe(false);
	});

	it('purchase is not allowed while impersonating, and never in a scope', () => {
		const buyer = persona({ grants: [P.marketplaceLeadsPurchase] });
		expect(can(buyer, P.marketplaceLeadsPurchase)).toBe(true);
		const session = {
			...buyer,
			impersonation: {
				session_id: '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
				tenant_display_name: 'Acme'
			}
		};
		expect(can(session, P.marketplaceLeadsPurchase)).toBe(false);
		expect(can(session, P.marketplaceLeadsBrowse)).toBe(false);
		const op = persona({
			isPlatform: true,
			isSuperUser: true,
			grants: [P.marketplaceLeadsPurchase]
		});
		expect(can(op, P.marketplaceLeadsPurchase, true)).toBe(false);
	});
});
