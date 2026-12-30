/**
 * C5-2: a LeadKart operator inside a company reads its business rules (Go admits `platform.tenants.view` there) and
 * is offered nothing to change, whatever permissions the token holds: Go refuses every write under the scope header
 * (`tenant_scope_read_only`). The session's `can` is the real rule (`isBlockedInTenantContext`), for a super user who
 * holds every name: the panel adds no rule of its own.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { settingsFixture } from './company-settings-fixtures.ts';

const h = vi.hoisted(() => ({ inTenantContext: true, held: ['*'] }));

vi.mock('#lib/features/auth/index.ts', async () => {
	const { P, isBlockedInTenantContext } = await import('#lib/features/auth/permissions.ts');
	return {
		P,
		session: {
			get inTenantContext() {
				return h.inTenantContext;
			},
			can: (p: string) =>
				(h.held.includes('*') || h.held.includes(p)) &&
				!(h.inTenantContext && isBlockedInTenantContext(p, true))
		}
	};
});
vi.mock('#lib/features/company-settings/queries.ts', () => ({
	companySettingsQuery: () => ({
		isPending: false,
		isError: false,
		error: null,
		data: settingsFixture(),
		refetch: vi.fn()
	}),
	saveCompanySettingsMutation: () => ({ mutateAsync: vi.fn() })
}));

import CompanySettingsPanel from '#lib/features/company-settings/components/CompanySettingsPanel.svelte';

let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
});

function open() {
	const target = document.body.appendChild(document.createElement('div'));
	component = mount(CompanySettingsPanel, { target });
	flushSync();
}

describe('the business rules inside a company, as an operator', () => {
	it('shows the rules but no Save, however many permissions the token holds', () => {
		open();
		expect(document.querySelector('form')).not.toBeNull();
		expect(document.body.textContent).toContain('Pricing');
		expect(document.querySelector('button[type="submit"]')).toBeNull();
		expect(
			[...document.querySelectorAll<HTMLInputElement>('form input')].every((i) => i.disabled)
		).toBe(true);
	});

	it("a company's own admin with the permission is offered the Save", () => {
		h.inTenantContext = false;
		open();
		expect(document.querySelector('button[type="submit"]')).not.toBeNull();
		h.inTenantContext = true;
	});
});
