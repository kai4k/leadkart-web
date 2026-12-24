/**
 * The Approvals app: a request opens through a real link into its own box and kind (`/approvals/{box}/{kind}/{id}`),
 * each box asks Go for its own role (permissions) or box and kind (discounts, write-offs), the empty boxes say what
 * they are, and "Request permission" is offered only to a caller who may submit.
 */
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';

const h = vi.hoisted(() => ({
	asked: [] as string[],
	requests: [] as unknown[],
	maySubmit: true,
	mayDecide: true,
	mayRecover: true,
	open: undefined as unknown,
	namesAsked: [] as string[][],
	goto: undefined as unknown as Mock,
	orderAsked: [] as string[],
	orderRequests: [] as unknown[],
	emailRolesAsked: [] as string[],
	params: [] as Array<() => unknown>,
	bulk: undefined as unknown as Mock
}));

vi.mock('$app/state', async () => {
	const { createReactiveUrlPage } = await import('../helpers/reactive-page.svelte.ts');
	return {
		page: createReactiveUrlPage(new URL('http://localhost/approvals/mine/permissions'))
	};
});
const approvalsQueries = vi.hoisted(() => ({
	bulkApproveMutation: () => ({ mutateAsync: h.bulk }),
	approvalsList: (
		getBox: () => string,
		getKind: () => string,
		enabled: () => boolean,
		getParams: () => unknown
	) => {
		if (enabled()) {
			h.orderAsked.push(`${getBox()}/${getKind()}`);
			h.params.push(getParams);
		}
		return {
			get items() {
				return h.orderRequests;
			},
			get state() {
				return h.orderRequests.length === 0 ? 'empty' : 'ready';
			},
			query: { isPending: false, isError: false, error: null },
			hasNextPage: false,
			isFetchingNextPage: false,
			sentinelRef: null,
			rootRef: null,
			error: null,
			loadMore: () => {}
		};
	}
}));
vi.mock('#lib/features/approvals/queries.ts', () => approvalsQueries);
vi.mock('#lib/features/approvals/queries', () => approvalsQueries);
vi.mock('#lib/features/approvals/components/ApprovalDetail.svelte', async () => ({
	default: (await import('../stubs/Empty.svelte')).default
}));
// the stub resolves a route id to itself; this one fills its params in, as the router does
vi.mock('$app/paths', async () => ({
	resolve: (await import('../helpers/kit-resolve.ts')).fillRoute
}));
vi.mock('$app/navigation', async (importOriginal) => {
	h.goto = vi.fn(() => Promise.resolve());
	return { ...(await importOriginal<Record<string, unknown>>()), goto: h.goto };
});
vi.mock('#lib/features/saved-views/index.ts', async () => ({
	SavedViewsMenu: (await import('../stubs/Empty.svelte')).default
}));
vi.mock('#lib/features/users/index.ts', () => ({
	nameMemberFilters: () => {},
	// the Administrator-tier rule for acting on a sign-in (identity.users.update, not below the tier, no impersonation)
	createMemberPermissions: () => ({
		get recoverAccounts() {
			return h.mayRecover;
		}
	}),
	memberNamesQuery: (getIds: () => string[]) => {
		h.namesAsked.push(getIds());
		return {
			data: new Map([
				['00000000-0000-4000-8000-000000000005', { display_name: 'Ravi Kumar', status: 'active' }]
			])
		};
	},
	attributionName: (names: Map<string, { display_name: string }>, id: string) =>
		names.get(id)?.display_name ?? 'Unknown member'
}));
vi.mock('#lib/features/permission-requests/index.ts', async () => {
	const vm = await import('#lib/features/permission-requests/view-models.ts');
	const Empty = (await import('../stubs/Empty.svelte')).default;
	return {
		PERMISSION_REQUEST_BOXES: vm.PERMISSION_REQUEST_BOXES,
		permissionRequestRow: vm.permissionRequestRow,
		PermissionRequestDetail: Empty,
		CreatePermissionRequestSheet: Empty,
		permissionRequestDetailQuery: () => ({
			get data() {
				return h.open;
			}
		}),
		permissionRequestsList: (
			getRole: () => string,
			enabled: () => boolean,
			getParams: () => unknown
		) => {
			if (enabled()) h.params.push(getParams);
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
	};
});
vi.mock('#lib/features/email-change-requests/index.ts', async () => {
	const vm = await import('#lib/features/email-change-requests/view-models.ts');
	const Empty = (await import('../stubs/Empty.svelte')).default;
	return {
		EMAIL_CHANGE_BOXES: vm.EMAIL_CHANGE_BOXES,
		emailChangeRow: vm.emailChangeRow,
		EmailChangeDetail: Empty,
		emailChangeList: (getRole: () => string, enabled: () => boolean) => {
			if (enabled()) h.emailRolesAsked.push(getRole());
			return {
				items: [],
				state: 'empty',
				query: { isPending: false, isError: false, error: null },
				hasNextPage: false,
				isFetchingNextPage: false,
				sentinelRef: null,
				rootRef: null,
				error: null,
				loadMore: vi.fn()
			};
		}
	};
});
vi.mock('#lib/features/stock-changes/index.ts', async () => {
	const vm = await import('#lib/features/stock-changes/view-models.ts');
	return {
		STOCK_CHANGE_BOXES: vm.STOCK_CHANGE_BOXES,
		stockChangeRow: vm.stockChangeRow,
		StockChangeDetail: (await import('../stubs/Empty.svelte')).default,
		stockChangeList: () => ({
			items: [],
			state: 'empty',
			query: { isPending: false, isError: false, error: null },
			hasNextPage: false,
			isFetchingNextPage: false,
			sentinelRef: null,
			rootRef: null,
			error: null,
			loadMore: vi.fn()
		})
	};
});
vi.mock('#lib/features/auth/index.ts', async () => {
	const { ACTION, P } = await import('#lib/features/auth/permissions.ts');
	return {
		ACTION,
		P,
		session: {
			// the approving permissions are their own switch; anything else is "may submit"
			canAny: (...p: string[]) =>
				p.some((x) => (x.endsWith('.approve') ? h.mayDecide : h.maySubmit)),
			can: () => h.maySubmit,
			principal: { membershipId: '00000000-0000-4000-8000-000000000777' }
		}
	};
});

import MemberFieldStub from '../stubs/MemberFieldStub.svelte';
import ApprovalsApp from '#lib/features/approvals/components/ApprovalsApp.svelte';
import { PERMISSION_QUEUE_LIST } from '#lib/features/permission-requests/list-config.ts';
import { createListState } from '#lib/hooks/index.ts';
import { BulkApproveResponse } from '#lib/api/generated/contract/orders.ts';
import { fake, fakeApproval, fakePermissionRequest } from '../../support/fake/vitest.ts';

const REQUEST_ID = '00000000-0000-4000-8000-000000000001';
const request = fakePermissionRequest({
	id: REQUEST_ID,
	requester_membership_id: '00000000-0000-4000-8000-000000000005',
	permission: 'crm.leads.reassign',
	duration_days: 30,
	reason: 'Cover the Indore leads while Ravi is on leave',
	state: 'pending'
});

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	h.asked = [];
	h.requests = [];
	h.maySubmit = true;
	h.mayDecide = true;
	h.mayRecover = true;
	h.open = undefined;
	h.namesAsked = [];
	h.orderAsked = [];
	h.orderRequests = [];
	h.emailRolesAsked = [];
	h.params = [];
	h.bulk = vi.fn();
	h.goto?.mockClear();
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});
const open = (props: {
	box: 'mine' | 'queue';
	kind?: 'permissions' | 'discounts' | 'write-offs' | 'email-changes';
	id?: string;
}) => {
	const requestList = createListState(PERMISSION_QUEUE_LIST);
	component = mount(ApprovalsApp, {
		target,
		props: { kind: 'permissions', requestList, memberField: MemberFieldStub, ...props }
	});
	flushSync();
};

describe('the permission queue filters', () => {
	it('only the queue offers filters and a sort', () => {
		open({ box: 'queue' });
		expect(target.querySelector('button[aria-expanded]:not([aria-haspopup])')).not.toBeNull();
		unmount(component!);
		open({ box: 'mine' });
		expect(target.querySelector('button[aria-expanded]:not([aria-haspopup])')).toBeNull();
	});
});

describe('discounts and write-offs (Orders)', () => {
	const DISCOUNT_ID = '00000000-0000-4000-8000-000000000042';
	it('each box asks Go for its box and kind, and a request opens in its own box and kind', () => {
		h.orderRequests = [
			fakeApproval({
				id: DISCOUNT_ID,
				kind: 'discount',
				state: 'pending',
				ref: 'QT-0935',
				customer_name: 'Gupta Medical',
				requester_name: 'Amit',
				value: 800,
				limit: 500
			})
		];
		open({ box: 'queue', kind: 'discounts' });
		expect(h.orderAsked.at(-1)).toBe('to_decide/discount');
		const link = target.querySelector<HTMLAnchorElement>('[data-testid="approvals-list"] a')!;
		expect(link.getAttribute('href')).toBe(`/approvals/queue/discounts/${DISCOUNT_ID}`);
		expect(link.textContent).toContain('QT-0935 · Gupta Medical');
		expect(link.textContent).toContain('Amit: 8% off, limit 5%');
		unmount(component!);
		open({ box: 'mine', kind: 'write-offs' });
		expect(h.orderAsked.at(-1)).toBe('mine/write_off');
	});

	it('the permission boxes never read the Orders requests', () => {
		open({ box: 'queue' });
		expect(h.orderAsked).toEqual([]);
	});

	it('the section nav offers every kind to decide, then every kind of my own', () => {
		open({ box: 'queue' });
		const hrefs = [
			...target.querySelectorAll<HTMLAnchorElement>('nav[aria-label="Approval boxes"] a')
		].map((a) => a.getAttribute('href'));
		expect(hrefs).toEqual([
			'/approvals/queue/permissions',
			'/approvals/queue/discounts',
			'/approvals/queue/write-offs',
			'/approvals/queue/email-changes',
			'/approvals/queue/stock-changes',
			'/approvals/mine/permissions',
			'/approvals/mine/discounts',
			'/approvals/mine/write-offs',
			'/approvals/mine/email-changes',
			'/approvals/mine/stock-changes'
		]);
	});

	it('Email changes: each box asks for its own role and the Orders requests are not read', () => {
		open({ box: 'queue', kind: 'email-changes' });
		expect(h.emailRolesAsked.at(-1)).toBe('approver');
		expect(h.orderAsked).toEqual([]);
		unmount(component!);
		open({ box: 'mine', kind: 'email-changes' });
		expect(h.emailRolesAsked.at(-1)).toBe('requester');
		expect(target.textContent).toContain('No requests yet');
	});

	it('a Manager-tier holder of identity.users.update gets no "Email changes to decide" box (Go keeps it empty)', () => {
		h.mayRecover = false;
		open({ box: 'queue' });
		const hrefs = [...document.querySelectorAll('nav[aria-label="Approval boxes"] a')].map((a) =>
			a.getAttribute('href')
		);
		expect(hrefs).not.toContain('/approvals/queue/email-changes');
		// their own requests are still theirs to read
		expect(hrefs).toContain('/approvals/mine/email-changes');
	});

	it('a member who may decide neither kind is offered neither to-decide box (APR-M10)', () => {
		h.mayDecide = false;
		h.mayRecover = false;
		open({ box: 'queue' });
		const hrefs = [
			...target.querySelectorAll<HTMLAnchorElement>('nav[aria-label="Approval boxes"] a')
		].map((a) => a.getAttribute('href'));
		expect(hrefs).toEqual([
			'/approvals/queue/permissions',
			'/approvals/mine/permissions',
			'/approvals/mine/discounts',
			'/approvals/mine/write-offs',
			'/approvals/mine/email-changes',
			'/approvals/mine/stock-changes'
		]);
	});
});

describe('the list', () => {
	it('a request opens through a link into its own box, and says what it is for', () => {
		h.requests = [request];
		open({ box: 'mine' });
		const link = target.querySelector<HTMLAnchorElement>(
			'[data-testid="permission-requests-list"] a'
		)!;
		expect(link.getAttribute('href')).toBe(`/approvals/mine/permissions/${REQUEST_ID}`);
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
		expect(link.getAttribute('href')).toBe(`/approvals/queue/permissions/${REQUEST_ID}`);
	});

	it('each box asks Go for its own role', () => {
		open({ box: 'mine' });
		expect(h.asked.at(-1)).toBe('requester');
		unmount(component!);
		open({ box: 'queue' });
		expect(h.asked.at(-1)).toBe('approver');
	});

	it('an empty queue says Nothing to decide, an empty own box says no requests yet', () => {
		open({ box: 'queue' });
		expect(target.textContent).toContain('Nothing to decide');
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
		expect(h.goto).toHaveBeenCalledWith(`/approvals/queue/permissions/${REQUEST_ID}`, {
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

describe('oldest first and bulk approve (ADR 0089)', () => {
	const ids = ['00000000-0000-4000-8000-000000000051', '00000000-0000-4000-8000-000000000052'];
	const two = () =>
		ids.map((id, i) =>
			fakeApproval({ id, kind: 'discount', state: 'pending', ref: `QT-000${i + 1}` })
		);
	const tick = () => {
		for (const box of target.querySelectorAll<HTMLElement>('[role="checkbox"]')) box.click();
		flushSync();
	};
	const press = (label: string) => {
		const found = [...document.querySelectorAll('button')].find((b) => {
			// the bulk bar's icon button is named with the count it acts on
			const name = b.getAttribute('aria-label') ?? b.textContent?.trim() ?? '';
			return name === label || name.startsWith(`${label} (`);
		});
		expect(found, label).toBeTruthy();
		found?.click();
		flushSync();
	};

	it('the queue asks Go for its own default order: nothing but the box and kind', () => {
		open({ box: 'queue', kind: 'discounts' });
		expect(h.params.at(-1)?.()).toEqual({});
	});

	it('approves the ticked requests, lists each skipped one with why, and keeps it ticked', async () => {
		h.orderRequests = two();
		h.bulk.mockResolvedValue(
			fake(BulkApproveResponse, {
				approved: 1,
				skipped: [{ approval_id: ids[1]!, code: 'not_pending' }]
			})
		);
		open({ box: 'queue', kind: 'discounts' });
		tick();
		press('Approve selected');
		press('Approve');
		await vi.waitFor(() =>
			expect(document.body.textContent).toContain('Already decided or withdrawn.')
		);
		expect(h.bulk).toHaveBeenCalledWith(expect.objectContaining({ ids, note: '' }));
		expect(document.body.textContent).toContain('1 request approved, 1 skipped');
		expect(document.body.textContent).toContain('QT-0002');
		expect(
			[...target.querySelectorAll('[role="checkbox"]')].map((c) => c.getAttribute('aria-checked'))
		).toEqual(['false', 'true']);
	});

	it('nothing is ticked in one’s own box or in the permission queue', () => {
		h.orderRequests = two();
		open({ box: 'mine', kind: 'discounts' });
		expect(target.querySelector('[role="checkbox"]')).toBeNull();
		unmount(component!);
		h.requests = [request];
		open({ box: 'queue' });
		expect(target.querySelector('[role="checkbox"]')).toBeNull();
	});
});
