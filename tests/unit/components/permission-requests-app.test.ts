/**
 * The Permission requests app: a request opens through a real link into its own box (`/permission-requests/{box}/{id}`),
 * each box asks Go for its own role, the empty boxes say what they are, and "Request permission" is offered only to a
 * caller who may submit.
 */
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';

const h = vi.hoisted(() => ({
	asked: [] as string[],
	requests: [] as unknown[],
	maySubmit: true,
	open: undefined as unknown,
	namesAsked: [] as string[][],
	goto: undefined as unknown as Mock
}));

vi.mock('$app/state', async () => {
	const { createReactiveUrlPage } = await import('../helpers/reactive-page.svelte.ts');
	return { page: createReactiveUrlPage(new URL('http://localhost/permission-requests/mine')) };
});
// the stub resolves a route id to itself; this one fills its params in, as the router does
vi.mock('$app/paths', () => ({
	resolve: (route: string, params: Record<string, string | undefined> = {}) =>
		route
			.replace('/(app)', '')
			.replace(/\[\[?\w+(?:=\w+)?\]?\]/g, (token) => {
				const name = token.replace(/[[\]]/g, '').split('=')[0];
				return params[name] ?? '';
			})
			.replace(/\/+$/, '')
}));
vi.mock('$app/navigation', async (importOriginal) => {
	h.goto = vi.fn(() => Promise.resolve());
	return { ...(await importOriginal<Record<string, unknown>>()), goto: h.goto };
});
vi.mock('#lib/features/users/index.ts', () => ({
	memberNamesQuery: (getIds: () => string[]) => {
		h.namesAsked.push(getIds());
		return {
			data: new Map([
				['00000000-0000-4000-8000-000000000005', { display_name: 'Ravi Kumar', is_active: true }]
			])
		};
	},
	attributionName: (names: Map<string, { display_name: string }>, id: string) =>
		names.get(id)?.display_name ?? 'Unknown member'
}));
vi.mock('#lib/features/permission-requests/queries.ts', () => ({
	permissionRequestDetailQuery: () => ({
		get data() {
			return h.open;
		}
	}),
	permissionRequestsList: (getRole: () => string) => {
		// the role the app asks Go for, read once as the list is made
		h.asked.push(getRole());
		return {
			get items() {
				return h.requests;
			},
			get state() {
				return h.requests.length === 0 ? 'empty' : 'ready';
			},
			query: { isPending: false, isError: false, error: null },
			hasNextPage: false,
			isFetchingNextPage: false,
			sentinelRef: null,
			rootRef: null,
			error: null,
			loadMore: vi.fn()
		};
	}
}));
vi.mock('#lib/features/auth/index.ts', async () => {
	const { ACTION } = await import('#lib/features/auth/permissions.ts');
	return {
		ACTION,
		session: {
			canAny: () => h.maySubmit,
			can: () => h.maySubmit,
			principal: { membershipId: '00000000-0000-4000-8000-000000000777' }
		}
	};
});
vi.mock(
	'#lib/features/permission-requests/components/PermissionRequestDetail.svelte',
	async () => ({
		default: (await import('../stubs/Empty.svelte')).default
	})
);
vi.mock(
	'#lib/features/permission-requests/components/CreatePermissionRequestSheet.svelte',
	async () => ({ default: (await import('../stubs/Empty.svelte')).default })
);

import PermissionRequestsApp from '#lib/features/permission-requests/components/PermissionRequestsApp.svelte';

const REQUEST_ID = '00000000-0000-4000-8000-000000000001';
const request = {
	id: REQUEST_ID,
	tenant_id: '00000000-0000-4000-8000-000000000900',
	requester_membership_id: '00000000-0000-4000-8000-000000000005',
	permission: 'crm.leads.reassign',
	duration_days: 30,
	reason: 'Cover the Indore leads while Ravi is on leave',
	state: 'pending',
	created_at: '2026-11-20T10:00:00+05:30',
	updated_at: '2026-11-20T10:00:00+05:30'
};

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	h.asked = [];
	h.requests = [];
	h.maySubmit = true;
	h.open = undefined;
	h.namesAsked = [];
	h.goto?.mockClear();
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});
const open = (props: { box: 'mine' | 'queue'; id?: string }) => {
	component = mount(PermissionRequestsApp, { target, props });
	flushSync();
};

describe('the list', () => {
	it('a request opens through a link into its own box, and says what it is for', () => {
		h.requests = [request];
		open({ box: 'mine' });
		const link = target.querySelector<HTMLAnchorElement>(
			'[data-testid="permission-requests-list"] a'
		)!;
		expect(link.getAttribute('href')).toBe(`/permission-requests/mine/${REQUEST_ID}`);
		expect(link.textContent).toContain('crm.leads.reassign');
		expect(link.textContent).toContain('30 days');
		expect(link.textContent).toContain('Pending');
	});

	it('the open request is the current row', () => {
		h.requests = [request];
		open({ box: 'queue', id: REQUEST_ID });
		const link = target.querySelector<HTMLAnchorElement>(
			'[data-testid="permission-requests-list"] a'
		)!;
		expect(link.getAttribute('aria-current')).toBe('true');
		expect(link.getAttribute('href')).toBe(`/permission-requests/queue/${REQUEST_ID}`);
	});

	it('each box asks Go for its own role', () => {
		open({ box: 'mine' });
		expect(h.asked.at(-1)).toBe('requester');
		unmount(component!);
		open({ box: 'queue' });
		expect(h.asked.at(-1)).toBe('approver');
	});

	it('an empty queue says Inbox zero, an empty own box says no requests yet', () => {
		open({ box: 'queue' });
		expect(target.textContent).toContain('Inbox zero');
		unmount(component!);
		open({ box: 'mine' });
		expect(target.textContent).toContain('No requests yet');
	});
});

describe('who asked (RW2-I11)', () => {
	it('the approver box names the requester on each row, from one names read for the page', () => {
		h.requests = [request];
		open({ box: 'queue' });
		const link = target.querySelector('[data-testid="permission-requests-list"] a')!;
		expect(link.textContent).toContain('Ravi Kumar');
		expect(h.namesAsked.at(-1)).toEqual([request.requester_membership_id]);
	});

	it("the caller's own box asks for no names", () => {
		h.requests = [request];
		open({ box: 'mine' });
		expect(h.namesAsked.every((ids) => ids.length === 0)).toBe(true);
	});
});

describe('a link to a request (RW2-M20)', () => {
	it("someone else's request opened in My requests moves to the approver's box", () => {
		h.open = request;
		open({ box: 'mine', id: REQUEST_ID });
		// in place, keeping the pane's history state (createPaneSelection)
		expect(h.goto).toHaveBeenCalledWith(`/permission-requests/queue/${REQUEST_ID}`, {
			replace: true,
			state: {}
		});
	});

	it("the caller's own request stays in My requests", () => {
		h.open = { ...request, requester_membership_id: '00000000-0000-4000-8000-000000000777' };
		open({ box: 'mine', id: REQUEST_ID });
		expect(h.goto).not.toHaveBeenCalled();
	});
});

describe('requesting', () => {
	it('is offered to a caller who may submit', () => {
		open({ box: 'mine' });
		expect(target.textContent).toContain('Request permission');
	});

	it('is not offered to one who may not', () => {
		h.maySubmit = false;
		open({ box: 'mine' });
		expect(target.textContent).not.toContain('Request permission');
	});
});
