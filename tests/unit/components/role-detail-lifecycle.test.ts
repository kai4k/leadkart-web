/**
 * RoleDetail's lifecycle: a role is made inactive and can come back (ADR 0073), never deleted. Only a caller holding
 * `identity.roles.manage` is offered either; a protected role and an inactive role are not edited.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import type { QueryClient } from '@tanstack/svelte-query';

const h = vi.hoisted(() => ({
	qc: undefined as unknown as QueryClient,
	role: {} as Record<string, unknown>,
	permissions: [] as string[]
}));
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc,
		{
			createQuery: (opts: () => { queryKey: readonly string[] }) => {
				const key = opts().queryKey;
				const data = key[1] === 'list' ? { roles: [] } : h.role;
				return { data, isPending: false, isError: false, error: null };
			}
		},
		{ swallowRejections: true }
	)
);
vi.mock('$app/state', () => ({
	page: {
		url: new URL('http://localhost/'),
		get data() {
			return { capabilities: { effective_permissions: h.permissions } };
		}
	}
}));
const empty = vi.hoisted(() => ({ default: undefined as unknown }));
vi.mock('#lib/components/ui/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	CopyButton: (empty.default = (await import('../stubs/Empty.svelte')).default),
	Tooltip: Object.fromEntries(
		['Root', 'Trigger', 'Content', 'Provider'].map((n) => [n, empty.default])
	)
}));
const gw = vi.hoisted(() => ({ reactivateRole: vi.fn(), deactivateRole: vi.fn() }));
vi.mock('#lib/features/roles/api.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	...gw
}));
vi.mock('#lib/features/roles/api', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	...gw
}));
import { createQueryClient } from '#lib/api/query-client.ts';
import RoleDetail from '#lib/features/roles/components/RoleDetail.svelte';
import { fakeRole } from '../../support/fake/vitest.ts';

// short ids ('r1') are what the assertions read: not held to Go's UUIDs
const role = (over: Record<string, unknown> = {}) =>
	fakeRole(
		{
			id: 'r1',
			name: 'Area lead',
			hierarchy_level: 5,
			permissions: ['crm.leads.read', 'crm.leads.read_team'],
			...over
		},
		{ lenient: true, include: [] }
	);

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	vi.clearAllMocks();
	h.qc = createQueryClient();
	vi.spyOn(h.qc, 'invalidateQueries').mockResolvedValue(undefined);
	h.permissions = ['identity.roles.update', 'identity.roles.manage'];
	h.role = role();
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});
const render = () => {
	component = mount(RoleDetail, { target, props: { roleId: 'r1' } });
	flushSync();
};
const button = (label: string) =>
	[...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === label);

describe('RoleDetail lifecycle', () => {
	it('an active custom role can be deactivated, and says it is not deleted', () => {
		render();
		expect(button('Deactivate')).toBeTruthy();
		expect(button('Reactivate')).toBeUndefined();
		expect(document.body.textContent).not.toMatch(/delete/i);
	});
	it('an inactive role can be reactivated and is not edited meanwhile', async () => {
		h.role = role({ is_active: false });
		gw.reactivateRole.mockResolvedValue(role());
		render();
		expect(document.body.textContent).toContain('This role is inactive');
		expect(button('Save properties')).toBeUndefined();
		expect(button('Deactivate')).toBeUndefined();
		button('Reactivate')!.click();
		await vi.waitFor(() => expect(gw.reactivateRole).toHaveBeenCalledWith('r1'));
	});
	it('a protected role has no lifecycle', () => {
		h.role = role({ is_system_default: true });
		render();
		expect(button('Deactivate')).toBeUndefined();
	});
	it('without identity.roles.manage there is no lifecycle, only the edits the caller may make', () => {
		h.permissions = ['identity.roles.update'];
		render();
		expect(button('Deactivate')).toBeUndefined();
		expect(button('Save properties')).toBeTruthy();
	});
});

describe('RoleDetail scope tiers', () => {
	it('says how far the role reaches, in plain words', () => {
		render();
		expect(document.body.textContent).toContain('Records this role reaches');
		const leads = [...document.querySelectorAll('li')].find((li) =>
			li.textContent?.includes('Leads')
		);
		expect(leads?.textContent).toContain('Own and team');
	});
	it('a read-only caller sees the same summary', () => {
		h.permissions = [];
		render();
		expect(document.body.textContent).toContain('Records this role reaches');
	});
});
