import { describe, expect, it } from 'vitest';
import {
	SCOPE_TIER_LABEL,
	scopeReach,
	scopeSummary,
	scopeTierOf,
	seesUnassignedLeads
} from '#lib/features/roles/scope-tiers.ts';

describe('scopeTierOf: the tier a permission name stands for (ADR 0076)', () => {
	it('names the family and tier of a team or company-wide read', () => {
		expect(scopeTierOf('crm.leads.read_team')).toEqual({ family: 'crm.leads', tier: 'team' });
		expect(scopeTierOf('orders.orders.read_all')).toEqual({ family: 'orders.orders', tier: 'all' });
	});
	it('a plain read is the own tier only where the family has wider tiers', () => {
		expect(scopeTierOf('crm.leads.read')).toEqual({ family: 'crm.leads', tier: 'own' });
		expect(scopeTierOf('tasks.work_items.read')).toEqual({
			family: 'tasks.work_items',
			tier: 'own'
		});
	});
	it('is null for a read that has no wider tier and for names that are not reads', () => {
		expect(scopeTierOf('inventory.catalog.read')).toBeNull();
		expect(scopeTierOf('crm.leads.manage')).toBeNull();
		expect(scopeTierOf('tenant.admin')).toBeNull();
	});
});

describe('scopeReach: how far a role sees in one family', () => {
	it('is the widest tier the role holds', () => {
		const held = ['crm.leads.read', 'crm.leads.read_team', 'crm.leads.read_all'];
		expect(scopeReach('crm.leads', held)).toBe('all');
		expect(scopeReach('crm.leads', held.slice(0, 2))).toBe('team');
		expect(scopeReach('crm.leads', held.slice(0, 1))).toBe('own');
	});
	it('a wider tier without the plain read is still that tier (Go resolves it as granted)', () => {
		expect(scopeReach('orders.orders', ['orders.orders.read_team'])).toBe('team');
	});
	it('is none when the role holds nothing in the family', () => {
		expect(scopeReach('crm.leads', ['orders.orders.read'])).toBe('none');
	});
	it('tenant.admin and the wildcard reach the whole company', () => {
		expect(scopeReach('crm.leads', ['tenant.admin'])).toBe('all');
		expect(scopeReach('tasks.work_items', ['*'])).toBe('all');
	});
});

describe('scopeSummary: one row per scoped family, named for people', () => {
	it('lists every scoped family in the catalogue order', () => {
		const rows = scopeSummary(['crm.leads.read_team', 'orders.orders.read']);
		expect(rows.map((r) => r.label)).toEqual([
			'Leads',
			'Tasks',
			'Quotations',
			'Orders',
			'Attendance',
			'Leave',
			'Daily reports',
			'Monthly reviews'
		]);
		expect(rows.map((r) => r.reach)).toEqual([
			'team',
			'none',
			'none',
			'own',
			'none',
			'none',
			'none',
			'none'
		]);
	});
	it("a LeadKart platform role holding platform.tenants.view sees everything, as Go's lead scope says (RW3-M9)", () => {
		const held = ['platform.tenants.view'];
		expect(scopeSummary(held, { platformCompany: true }).map((r) => r.reach)).toEqual(
			Array(8).fill('all')
		);
		// a company's role cannot reach that far by it (the name is platform-reserved there)
		expect(scopeSummary(held).every((r) => r.reach === 'none')).toBe(true);
	});
	it('says whether the holders see the unassigned lead pool (V5): its permission, or seeing everything', () => {
		expect(seesUnassignedLeads(['crm.leads.read'])).toBe(false);
		expect(seesUnassignedLeads(['crm.leads.read', 'crm.leads.read_unassigned'])).toBe(true);
		expect(seesUnassignedLeads(['crm.leads.read_all'])).toBe(true);
		expect(seesUnassignedLeads(['tenant.admin'])).toBe(true);
		expect(seesUnassignedLeads(['platform.tenants.view'], { platformCompany: true })).toBe(true);
		expect(seesUnassignedLeads(['platform.tenants.view'])).toBe(false);
	});
	it('every tier has a plain-words label', () => {
		expect(SCOPE_TIER_LABEL).toEqual({
			none: 'No access',
			own: 'Own records',
			team: 'Own and team',
			all: 'Whole company'
		});
	});
});
