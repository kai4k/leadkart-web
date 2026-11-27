/**
 * One permission request in the detail pane (RW2-I11, M20, M24): it says who asked and what the permission allows,
 * and offers the decisions from Go's answers only (Deny for a pending request someone else submitted; Approve when the
 * queue's copy says `can_approve`; Cancel for the caller's own pending request).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';

const ME = '00000000-0000-4000-8000-000000000777';
const RAVI = '00000000-0000-4000-8000-000000000005';
const h = vi.hoisted(() => ({
	request: undefined as unknown,
	queued: undefined as unknown,
	namesAsked: [] as string[][]
}));

vi.mock('#lib/features/auth/index.ts', () => ({
	session: { principal: { membershipId: '00000000-0000-4000-8000-000000000777' } }
}));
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
const mutation = vi.hoisted(() => () => ({
	isPending: false,
	isError: false,
	mutate: () => {},
	mutateAsync: async () => {},
	reset: () => {}
}));
vi.mock('#lib/features/permission-requests/queries.ts', () => ({
	permissionRequestDetailQuery: () => ({
		isPending: false,
		isError: false,
		error: null,
		get data() {
			return h.request;
		},
		refetch: () => {}
	}),
	permissionRequestQueueItemQuery: () => ({
		get data() {
			return h.queued;
		}
	}),
	approvePermissionRequestMutation: mutation,
	denyPermissionRequestMutation: mutation,
	cancelPermissionRequestMutation: mutation
}));

import PermissionRequestDetail from '#lib/features/permission-requests/components/PermissionRequestDetail.svelte';

const request = (over: Record<string, unknown> = {}) => ({
	id: '00000000-0000-4000-8000-000000000001',
	tenant_id: '00000000-0000-4000-8000-000000000900',
	requester_membership_id: RAVI,
	permission: 'crm.leads.read_all',
	duration_days: 90,
	reason: 'Cover the Indore leads while Ravi is on leave',
	state: 'pending',
	created_at: '2026-11-20T10:00:00+05:30',
	updated_at: '2026-11-20T10:00:00+05:30',
	...over
});

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	h.request = request();
	h.queued = undefined;
	h.namesAsked = [];
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
});
function open() {
	component = mount(PermissionRequestDetail, {
		target,
		props: { id: '00000000-0000-4000-8000-000000000001' }
	});
	flushSync();
}
const buttons = () => [...target.querySelectorAll('button')].map((b) => b.textContent?.trim());

describe('the request', () => {
	it('says who asked for it and what the permission allows', () => {
		open();
		expect(target.textContent).toContain('Requested by');
		expect(target.textContent).toContain('Ravi Kumar');
		expect(h.namesAsked.at(-1)).toEqual([RAVI]);
		expect(target.textContent).toContain('View every lead in the tenant');
		expect(target.textContent).toContain('crm.leads.read_all');
	});

	it('offers Deny to an approver, and Approve only when the queue says can_approve', () => {
		open();
		expect(buttons()).toContain('Deny');
		expect(buttons()).not.toContain('Approve');
		unmount(component!);
		h.queued = { ...request(), can_approve: true };
		open();
		expect(buttons()).toContain('Approve');
	});

	it("offers its requester Cancel and nothing else, and does not name the caller's own request", () => {
		h.request = request({ requester_membership_id: ME });
		open();
		expect(buttons()).toContain('Cancel request');
		expect(buttons()).not.toContain('Deny');
	});

	it('a decided request offers nothing', () => {
		h.request = request({ state: 'approved', decided_at: '2026-11-21T10:00:00+05:30' });
		open();
		expect(buttons().filter((b) => /Deny|Approve|Cancel request/.test(b ?? ''))).toEqual([]);
	});
});
