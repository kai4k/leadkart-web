/**
 * The roles screen and its detail both want the company's roles (the list pane, the parent / permission pickers).
 * They are different queries (a paged list and a plain read) and used to ask Go twice for the same answer, at the same
 * moment. One shared read answers both (429: one read per resource per mount).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient } from '@tanstack/svelte-query';

const gw = vi.hoisted(() => ({ listRoles: vi.fn() }));
vi.mock('#lib/features/roles/api.ts', () => gw);
vi.mock('#lib/features/roles/api', () => gw);
vi.mock('#lib/api/mutations.ts', () => ({ createResourceMutation: vi.fn() }));

import { readRoles, rolesKeys } from '#lib/features/roles/queries.ts';

let qc: QueryClient;
beforeEach(() => {
	vi.clearAllMocks();
	qc = new QueryClient();
	gw.listRoles.mockResolvedValue({ roles: [], status_counts: { active: 0, inactive: 0 } });
});

describe('readRoles', () => {
	it('two readers at once ask Go once', async () => {
		await Promise.all([readRoles(qc, 'active'), readRoles(qc, 'active')]);
		expect(gw.listRoles).toHaveBeenCalledTimes(1);
	});

	it('a reader a moment later is answered from the first read', async () => {
		await readRoles(qc, 'active');
		await readRoles(qc, 'active');
		expect(gw.listRoles).toHaveBeenCalledTimes(1);
	});

	it('another status is another read', async () => {
		await readRoles(qc, 'active');
		await readRoles(qc, 'inactive');
		expect(gw.listRoles).toHaveBeenCalledTimes(2);
	});

	it('a write that invalidates the roles lists makes the next read ask again', async () => {
		await readRoles(qc, 'active');
		await qc.invalidateQueries({ queryKey: rolesKeys.list() });
		await readRoles(qc, 'active');
		expect(gw.listRoles).toHaveBeenCalledTimes(2);
	});
});
