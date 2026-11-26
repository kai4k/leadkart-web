/**
 * One permission request in the detail pane: what it says, and which decisions are OFFERED. The offer comes from Go's
 * answers only (the detail is shown to the requester or to someone who may deny; `can_approve` rides on the queue
 * copy), never from a permission or rank rule in the browser. Go still decides each one.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';

const h = vi.hoisted(() => ({
	request: {} as Record<string, unknown>,
	queued: null as unknown,
	idle: () => ({
		mutate: vi.fn(),
		mutateAsync: vi.fn(),
		reset: vi.fn(),
		error: null,
		isPending: false
	})
}));
const base = {
	id: '00000000-0000-4000-8000-000000000001',
	tenant_id: '00000000-0000-4000-8000-000000000900',
	state: 'pending',
	permission: 'crm.leads.reassign',
	duration_days: 30,
	reason: 'Cover the Indore leads while Ravi is on leave',
	requester_membership_id: 'someone-else',
	created_at: '2026-11-20T10:00:00+05:30',
	updated_at: '2026-11-20T10:00:00+05:30'
};

vi.mock('#lib/features/permission-requests/queries.ts', () => ({
	permissionRequestDetailQuery: () => ({
		isPending: false,
		isError: false,
		error: null,
		get data() {
			return h.request;
		}
	}),
	permissionRequestQueueItemQuery: () => ({
		get data() {
			return h.queued;
		}
	}),
	approvePermissionRequestMutation: h.idle,
	denyPermissionRequestMutation: h.idle,
	cancelPermissionRequestMutation: h.idle
}));
vi.mock('#lib/features/auth/index.ts', () => ({ session: { principal: { membershipId: 'me' } } }));

import Detail from '#lib/features/permission-requests/components/PermissionRequestDetail.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	h.request = { ...base };
	h.queued = null;
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});
const render = () => {
	component = mount(Detail, { target, props: { id: base.id } });
	flushSync();
};
const buttons = () =>
	[...target.querySelectorAll('button')].map((b) => b.textContent?.trim()).filter(Boolean);

describe('the detail says what was asked for', () => {
	it('the permission, how long, why, and the state', () => {
		render();
		expect(target.textContent).toContain('crm.leads.reassign');
		expect(target.textContent).toContain('30 days');
		expect(target.textContent).toContain('Cover the Indore leads while Ravi is on leave');
		expect(target.textContent).toContain('Pending');
	});
});

describe('which decisions are offered', () => {
	it("a pending request someone else made: Deny, and Approve only when the queue's copy says can_approve", () => {
		h.queued = { ...base, can_approve: true };
		render();
		expect(buttons()).toEqual(expect.arrayContaining(['Approve', 'Deny']));
		unmount(component!);
		h.queued = { ...base, can_approve: false };
		render();
		expect(buttons()).toContain('Deny');
		expect(buttons()).not.toContain('Approve');
	});

	it('the queue not answering yet offers Deny only (it needs no queue scan)', () => {
		h.queued = undefined;
		render();
		expect(buttons()).toContain('Deny');
		expect(buttons()).not.toContain('Approve');
	});

	it('my own pending request can be cancelled, never decided', () => {
		h.request = { ...base, requester_membership_id: 'me' };
		render();
		expect(buttons()).toContain('Cancel request');
		expect(buttons()).not.toContain('Deny');
		expect(buttons()).not.toContain('Approve');
	});

	it('a settled request offers nothing, and says how it was decided', () => {
		h.request = {
			...base,
			state: 'denied',
			decided_at: '2026-11-21T09:00:00+05:30',
			decision_reason: 'Ask your manager first'
		};
		render();
		expect(buttons()).not.toEqual(expect.arrayContaining(['Approve']));
		expect(buttons()).not.toContain('Deny');
		expect(buttons()).not.toContain('Cancel request');
		expect(target.textContent).toContain('Ask your manager first');
	});
});
