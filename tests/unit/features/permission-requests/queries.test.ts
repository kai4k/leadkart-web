import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
	query: undefined as undefined | (() => Record<string, unknown>),
	list: undefined as undefined | Record<string, unknown>,
	qc: undefined as unknown as QueryClient
}));
vi.mock('@tanstack/svelte-query', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	createQuery: (fn: () => Record<string, unknown>) => {
		h.query = fn;
		return {};
	},
	useQueryClient: () => h.qc
}));
vi.mock('#lib/hooks/index.ts', () => ({
	createInfiniteList: (o: Record<string, unknown>) => {
		h.list = o;
		return {};
	}
}));
vi.mock('#lib/api/mutations.ts', () => ({ createResourceMutation: vi.fn() }));
const gw = vi.hoisted(() => ({
	getPermissionRequest: vi.fn(),
	listPermissionRequests: vi.fn()
}));
vi.mock('#lib/features/permission-requests/api.ts', () => gw);
vi.mock('#lib/features/permission-requests/api', () => gw);

import { QueryClient } from '@tanstack/svelte-query';
import {
	permissionRequestDetailQuery,
	permissionRequestsList
} from '#lib/features/permission-requests/queries.ts';

beforeEach(() => {
	vi.clearAllMocks();
	h.qc = new QueryClient();
});

/** The list's read as the list gets it (`createInfiniteList({ read })`): its key and page read for the current params. */
const listRead = () =>
	(
		h.list!.read as () => {
			queryKey: unknown[];
			queryFn: (c: { cursor?: string; signal: AbortSignal }) => Promise<unknown>;
		}
	)();

describe('permissionRequestDetailQuery reads its id through a getter (one observer per component)', () => {
	it('follows the getter without being re-created', () => {
		let id = 'a';
		permissionRequestDetailQuery(() => id);
		expect(h.query!().queryKey).toEqual(['permission-requests', 'detail', 'a']);
		id = 'b';
		expect(h.query!().queryKey).toEqual(['permission-requests', 'detail', 'b']);
		id = '';
		expect(h.query!().enabled).toBe(false);
	});
});

describe('permissionRequestsList (m10: every page is reachable)', () => {
	it('keys on the role getter and threads the cursor to the gateway', async () => {
		let role: 'requester' | 'approver' = 'requester';
		permissionRequestsList(() => role);
		const key = () => listRead().queryKey;
		expect(key()).toEqual(['permission-requests', 'list', 'requester']);
		role = 'approver';
		expect(key()).toEqual(['permission-requests', 'list', 'approver']);

		gw.listPermissionRequests.mockResolvedValue({ items: [], has_more: false });
		const signal = new AbortController().signal;
		await listRead().queryFn({ cursor: 'c2', signal });
		expect(gw.listPermissionRequests).toHaveBeenCalledWith(
			{ role: 'approver', cursor: 'c2' },
			signal,
			undefined // no load transport: the page's own read
		);
	});
});

describe('permissionRequestsList filters', () => {
	it('a changed filter is a new key, so no cursor of the old one is reused', async () => {
		let requester = undefined as string[] | undefined;
		permissionRequestsList(
			() => 'approver',
			() => true,
			() => ({ sort: 'created:desc', requester })
		);
		const before = JSON.stringify(listRead().queryKey);
		requester = ['m1'];
		expect(JSON.stringify(listRead().queryKey)).not.toBe(before);

		gw.listPermissionRequests.mockResolvedValue({ items: [], has_more: false });
		const signal = new AbortController().signal;
		await listRead().queryFn({ cursor: undefined, signal });
		expect(gw.listPermissionRequests).toHaveBeenCalledWith(
			{ role: 'approver', sort: 'created:desc', requester: ['m1'], cursor: undefined },
			signal,
			undefined
		);
	});
});
