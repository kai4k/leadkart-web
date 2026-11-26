/**
 * The leaver handover page reads the leaver's leads (`GET /crm/leads`, `crm.leads.read`) and moves them
 * (`POST /crm/leads/bulk-assign`, `crm.leads.assign`): offering it needs both, not just the right to assign.
 */
import { describe, expect, it, vi } from 'vitest';

const held = vi.hoisted(() => ({ set: new Set<string>() }));
vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: { canAny: (...p: string[]) => p.some((x) => held.set.has(x)) }
}));

import { createMemberPermissions } from '#lib/features/users/member-permissions.svelte.ts';
import { P } from '#lib/features/auth/permissions.ts';
import { SALES_EXECUTIVE, TEAM_LEAD } from '../../../support/go-personas';

describe('createMemberPermissions().handoverTasks / handover', () => {
	it('tasks need tasks.work_items.reassign AND tasks.work_items.read; the page opens for either kind of work', () => {
		held.set = new Set([P.tasksReassign]);
		expect(createMemberPermissions().handoverTasks).toBe(false);
		expect(createMemberPermissions().handover).toBe(false);
		held.set = new Set([P.tasksReassign, P.tasksRead]);
		expect(createMemberPermissions().handoverTasks).toBe(true);
		expect(createMemberPermissions().handoverLeads).toBe(false);
		expect(createMemberPermissions().handover).toBe(true);
		held.set = new Set([P.crmLeadsAssign, P.crmLeadsRead]);
		expect(createMemberPermissions().handover).toBe(true);
	});
});

describe("Go's seeded roles (the persona builder, pinned to Go's role files)", () => {
	it('a Team Lead can hand over leads and tasks; a Sales Executive can hand over neither', () => {
		held.set = new Set(TEAM_LEAD.effective_permissions);
		expect(createMemberPermissions()).toMatchObject({ handoverLeads: true, handoverTasks: true });
		held.set = new Set(SALES_EXECUTIVE.effective_permissions);
		expect(createMemberPermissions()).toMatchObject({
			handoverLeads: false,
			handoverTasks: false,
			handover: false
		});
	});
});

describe('createMemberPermissions().handoverLeads', () => {
	it('needs crm.leads.assign AND crm.leads.read', () => {
		held.set = new Set([P.crmLeadsAssign]);
		expect(createMemberPermissions().handoverLeads).toBe(false);
		held.set = new Set([P.crmLeadsRead]);
		expect(createMemberPermissions().handoverLeads).toBe(false);
		held.set = new Set([P.crmLeadsAssign, P.crmLeadsRead]);
		expect(createMemberPermissions().handoverLeads).toBe(true);
	});
});
