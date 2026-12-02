/**
 * The decisions on a permission request, once chosen: Approve sends the request with an optional trimmed note, Deny
 * refuses to go without a reason and sends it trimmed, Cancel asks first and closes on success (a refusal leaves the
 * dialog open: the global handler has already said why). A request the caller did not submit names its requester;
 * a decided one shows when and why, and when the grant expires.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';

const ME = '00000000-0000-4000-8000-000000000777';
const RAVI = '00000000-0000-4000-8000-000000000005';
const ID = '00000000-0000-4000-8000-000000000001';
const h = vi.hoisted(() => ({
	request: undefined as unknown,
	queued: undefined as unknown,
	approve: [] as unknown[],
	deny: [] as unknown[],
	cancel: [] as unknown[],
	cancelFails: false
}));

vi.mock('#lib/features/auth/index.ts', () => ({
	session: { principal: { membershipId: '00000000-0000-4000-8000-000000000777' } }
}));
vi.mock('#lib/features/users/index.ts', () => ({
	memberNamesQuery: () => ({ data: new Map() }),
	attributionName: (names: Map<string, { display_name: string }>, id: string) =>
		names.get(id)?.display_name ?? 'Unknown member'
}));
const queries = vi.hoisted(() => {
	const mutation =
		(sent: () => unknown[], fails: () => boolean = () => false) =>
		() => ({
			isPending: false,
			isError: false,
			error: null,
			mutate: (v: unknown) => sent().push(v),
			mutateAsync: (v: unknown) => {
				sent().push(v);
				return fails() ? Promise.reject(new Error('refused')) : Promise.resolve(null);
			},
			reset: () => {}
		});
	return {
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
		approvePermissionRequestMutation: mutation(() => h.approve),
		denyPermissionRequestMutation: mutation(() => h.deny),
		cancelPermissionRequestMutation: mutation(
			() => h.cancel,
			() => h.cancelFails
		)
	};
});
vi.mock('#lib/features/permission-requests/queries.ts', () => queries);
vi.mock('#lib/features/permission-requests/queries', () => queries);

import PermissionRequestDetail from '#lib/features/permission-requests/components/PermissionRequestDetail.svelte';
import { fakePermissionRequest } from '../../../support/fake/vitest.ts';

const request = (over: Record<string, unknown> = {}) =>
	fakePermissionRequest({
		id: ID,
		requester_membership_id: RAVI,
		permission: 'crm.leads.read_all',
		duration_days: 90,
		reason: 'Cover the Indore leads while Ravi is on leave',
		state: 'pending',
		...over
	});

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	h.request = request();
	h.queued = { ...request(), can_approve: true };
	h.approve = [];
	h.deny = [];
	h.cancel = [];
	h.cancelFails = false;
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
});
function open() {
	component = mount(PermissionRequestDetail as never, { target, props: { id: ID } });
	flushSync();
}
const button = (name: string) =>
	[...document.body.querySelectorAll('button')].filter((b) => b.textContent?.trim() === name);
const fill = (name: string, value: string) => {
	const el = document.querySelector<HTMLTextAreaElement | HTMLInputElement>(`[name="${name}"]`)!;
	el.value = value;
	el.dispatchEvent(new Event('input', { bubbles: true }));
	flushSync();
};
const submit = (formId: string) => {
	document.querySelector<HTMLFormElement>(`#${formId}`)!.requestSubmit();
	flushSync();
};

describe('Approve', () => {
	it('sends the request with the note trimmed', async () => {
		open();
		button('Approve')[0]!.click();
		flushSync();
		expect(document.body.textContent).toContain('Approve this request');
		fill('decision_reason', '  Fine for the quarter  ');
		submit('permission-request-approve-form');
		await vi.waitFor(() => expect(h.approve).toHaveLength(1));
		expect(h.approve[0]).toEqual({ id: ID, decision_reason: 'Fine for the quarter' });
	});

	it('the note is optional: a blank one sends none', async () => {
		open();
		button('Approve')[0]!.click();
		flushSync();
		submit('permission-request-approve-form');
		await vi.waitFor(() => expect(h.approve).toHaveLength(1));
		expect(h.approve[0]).toEqual({ id: ID, decision_reason: undefined });
	});
});

describe('Deny', () => {
	it('will not go without a reason', async () => {
		open();
		button('Deny')[0]!.click();
		flushSync();
		submit('permission-request-deny-form');
		await vi.waitFor(() =>
			expect(
				document.querySelector('#permission-request-deny-form [data-slot="field-error"]')
			).not.toBeNull()
		);
		expect(h.deny).toEqual([]);
	});

	it('sends the reason trimmed', async () => {
		open();
		button('Deny')[0]!.click();
		flushSync();
		fill('decision_reason', '  Not for this territory ');
		submit('permission-request-deny-form');
		await vi.waitFor(() => expect(h.deny).toHaveLength(1));
		expect(h.deny[0]).toEqual({ id: ID, decision_reason: 'Not for this territory' });
	});
});

describe('Cancel', () => {
	beforeEach(() => {
		h.request = request({ requester_membership_id: ME });
	});
	const confirm = () => button('Cancel request').at(-1)!;

	it('asks first, then withdraws the request by its id and closes', async () => {
		open();
		button('Cancel request')[0]!.click();
		flushSync();
		expect(document.body.textContent).toContain('Cancel this request?');
		expect(h.cancel).toEqual([]);
		confirm().click();
		await vi.waitFor(() => expect(h.cancel).toEqual([ID]));
		await vi.waitFor(() => expect(document.body.textContent).not.toContain('Cancel this request?'));
	});

	it('a refusal leaves the dialog open (the global handler said why)', async () => {
		h.cancelFails = true;
		open();
		button('Cancel request')[0]!.click();
		flushSync();
		confirm().click();
		await vi.waitFor(() => expect(h.cancel).toEqual([ID]));
		await Promise.resolve();
		flushSync();
		expect(document.body.textContent).toContain('Cancel this request?');
	});
});

describe('the facts', () => {
	it('the caller’s own request does not name a requester', () => {
		h.request = request({ requester_membership_id: ME });
		open();
		expect(target.textContent).not.toContain('Requested by');
	});

	it('a decided request shows when, why and until when the grant runs', () => {
		h.request = request({
			state: 'approved',
			decided_at: '2026-11-21T10:00:00+05:30',
			decision_reason: 'Covered by the leave plan',
			expires_at: '2027-02-19T10:00:00+05:30'
		});
		open();
		expect(target.textContent).toContain('Decided');
		expect(target.textContent).toContain('Covered by the leave plan');
		expect(target.textContent).toContain('Grant expires');
	});

	it('a pending one shows none of those', () => {
		open();
		expect(target.textContent).not.toContain('Decided');
		expect(target.textContent).not.toContain('Grant expires');
	});
});
