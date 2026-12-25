/**
 * ADR 0076 section 3.2: the three new permission keys, the two new seeded roles and the manager tier
 * moving from "read all" to "read team". The persona builder is the web's copy of Go's role catalogue
 * (held against Go's file in go-personas-pinned.test.ts once the pin moves past Phase A).
 */
import { describe, expect, it } from 'vitest';
import { P } from '#lib/features/auth/permissions.ts';
import {
	PERMISSION_CATALOGUE,
	PLATFORM_RESERVED
} from '#lib/features/roles/permissions-catalogue.ts';
import { visibleApps } from '#lib/config/nav.ts';
import { effectivePermissions, persona, SEEDED } from '../../../support/go-personas.ts';

const NEW_KEYS = [
	'crm.leads.read_unassigned',
	'tasks.work_items.read_team',
	'platform.audit.view'
] as const;

describe('new permission keys', () => {
	it('P names them and the catalogue lists them', () => {
		expect(P.crmLeadsReadUnassigned).toBe('crm.leads.read_unassigned');
		expect(P.tasksReadTeam).toBe('tasks.work_items.read_team');
		expect(P.platformAuditView).toBe('platform.audit.view');
		const names = PERMISSION_CATALOGUE.map((e) => e.name);
		for (const k of NEW_KEYS) expect(names).toContain(k);
	});

	it('platform.audit.view is platform-reserved; the other two are not', () => {
		expect(PLATFORM_RESERVED.has('platform.audit.view')).toBe(true);
		expect(PLATFORM_RESERVED.has('crm.leads.read_unassigned')).toBe(false);
		expect(PLATFORM_RESERVED.has('tasks.work_items.read_team')).toBe(false);
	});

	it('tenant.admin implies the first two and never the audit view', () => {
		const eff = effectivePermissions({ permissions: ['tenant.admin'] });
		expect(eff).toContain('crm.leads.read_unassigned');
		expect(eff).toContain('tasks.work_items.read_team');
		expect(eff).not.toContain('platform.audit.view');
	});
});

describe('seeded roles', () => {
	it('adds Accounts Manager (20) and Accounts Executive (50)', () => {
		expect(SEEDED['Accounts Manager']?.level).toBe(20);
		expect(SEEDED['Accounts Executive']?.level).toBe(50);
		expect(SEEDED['Accounts Manager']!.grants).toEqual(
			expect.arrayContaining([P.ordersOrdersReadAll, P.ordersOrdersManage, P.tasksReadTeam])
		);
	});

	it('managers and the team lead read their team, not the company', () => {
		for (const r of ['Senior Manager', 'Sales Manager'] as const) {
			const g = SEEDED[r]!.grants;
			expect(g, r).toContain(P.crmLeadsReadTeam);
			expect(g, r).toContain(P.crmLeadsReadUnassigned);
			expect(g, r).toContain(P.tasksReadTeam);
			expect(g, r).not.toContain(P.crmLeadsReadAll);
			expect(g, r).not.toContain(P.tasksReadAll);
		}
		expect(SEEDED['Team Lead']!.grants).toContain(P.tasksReadTeam);
		expect(SEEDED['Team Lead']!.grants).not.toContain(P.crmLeadsReadUnassigned);
	});

	it('no seeded role below the Administrator tier holds a company-wide lead or task read', () => {
		for (const [name, role] of Object.entries(SEEDED)) {
			if (role.level <= 10) continue;
			expect(role.grants, name).not.toContain(P.crmLeadsReadAll);
			expect(role.grants, name).not.toContain(P.tasksReadAll);
		}
	});
});

describe('visibleApps follows the permissions', () => {
	const keys = (r: Parameters<typeof persona>[0]) => visibleApps(persona(r)).map((a) => a.key);

	it('a Sales Manager sees Leads, Orders and Team (team tier, no read_all)', () => {
		expect(keys({ roles: ['Sales Manager'] })).toEqual(
			expect.arrayContaining(['leads', 'orders', 'team'])
		);
	});

	it('an Accounts Manager sees Orders and Team but not Leads', () => {
		const k = keys({ roles: ['Accounts Manager'] });
		expect(k).toEqual(expect.arrayContaining(['orders', 'team']));
		expect(k).not.toContain('leads');
	});

	it('an Accounts Executive sees Orders and Team (own reports and reviews) but not Leads', () => {
		const k = keys({ roles: ['Accounts Executive'] });
		expect(k).toEqual(expect.arrayContaining(['orders', 'team']));
		expect(k).not.toContain('leads');
	});
});
