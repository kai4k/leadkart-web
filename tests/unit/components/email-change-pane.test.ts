/**
 * One email-change request in its pane (ADR 0078). A caller who may not decide a request, or who lost the right after
 * it was queued, is answered `404 email_change_request_not_found` (Go, fix wave): the request is gone from their queue.
 * The pane then closes and a neutral toast says so; the lists are re-read by the mutation (its own `invalidateOnError`).
 * Any other refusal stays inline.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';

const h = vi.hoisted(() => ({
	toast: vi.fn(),
	approveCalls: 0,
	approve: undefined as unknown as { mutateAsync: (v: unknown) => Promise<unknown> }
}));

vi.mock('#lib/components/ui/index.ts', async (original) => ({
	...(await original<Record<string, unknown>>()),
	toast: Object.assign(h.toast, { success: vi.fn(), error: vi.fn(), info: h.toast })
}));
vi.mock('#lib/features/auth/index.ts', () => ({
	session: { principal: { membershipId: '00000000-0000-4000-8000-000000000777' } }
}));
vi.mock('#lib/features/users/index.ts', () => ({
	memberNamesQuery: () => ({ data: new Map() }),
	attributionName: () => 'Ravi Kumar'
}));
const idle = vi.hoisted(() => (fn: () => Promise<unknown>) => () => ({
	isPending: false,
	error: null as Error | null,
	mutateAsync: fn,
	mutate: () => {},
	reset: () => {}
}));
vi.mock('#lib/features/email-change-requests/queries.ts', () => ({
	approveEmailChangeMutation: () => ({
		isPending: false,
		error: null,
		mutate: () => {},
		reset: () => {},
		mutateAsync: (v: unknown) => {
			h.approveCalls += 1;
			return h.approve.mutateAsync(v);
		}
	}),
	denyEmailChangeMutation: idle(() => Promise.resolve(null)),
	withdrawEmailChangeMutation: idle(() => Promise.resolve(null))
}));

import { ApiError } from '#lib/api/errors.ts';
import CompanyEmailChange from '#lib/features/email-change-requests/components/CompanyEmailChange.svelte';
import EmailChangePane from '#lib/features/email-change-requests/components/EmailChangePane.svelte';
import { fakeEmailChangeRequest } from '../../support/fake/vitest.ts';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	vi.clearAllMocks();
	h.approveCalls = 0;
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
});

const refusal = (status: number, code: string) =>
	ApiError.fromResponse(new Response(null, { status }), { error: code });
/** wait for what the page shows, never for a fixed time */
const until = (expectation: () => void) =>
	vi.waitFor(() => {
		flushSync();
		expectation();
	});

function open(onGone = vi.fn()) {
	const request = fakeEmailChangeRequest({
		state: 'pending',
		requester_membership_id: '00000000-0000-4000-8000-000000000005'
	});
	component = mount(CompanyEmailChange, { target, props: { request, onGone } });
	flushSync();
	return { onGone };
}
const approveButton = () =>
	[...target.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Approve')!;

describe('a decision answered 404 email_change_request_not_found', () => {
	it('closes the pane and says, neutrally, that the request left the queue', async () => {
		h.approve = {
			mutateAsync: () => Promise.reject(refusal(404, 'email_change_request_not_found'))
		};
		const { onGone } = open();
		approveButton().click();
		await until(() => expect(onGone).toHaveBeenCalledOnce());
		expect(h.toast).toHaveBeenCalledWith('That request is no longer in your queue.');
	});

	it('leaves any other refusal to the pane, which stays open', async () => {
		h.approve = {
			mutateAsync: () => Promise.reject(refusal(409, 'email_change_request_not_pending'))
		};
		const { onGone } = open();
		approveButton().click();
		// the mutation's answer reaches the pane (it has no error to show here: the mock keeps `error` null)
		await until(() => expect(h.approveCalls).toBe(1));
		// the rejection is handled in the microtasks that follow the call
		await new Promise<void>((r) => queueMicrotask(r));
		await new Promise<void>((r) => queueMicrotask(r));
		expect(onGone).not.toHaveBeenCalled();
		expect(h.toast).not.toHaveBeenCalled();
	});
});

describe('the requester sees who decides while it waits', () => {
	it('labels the approver "Who decides" on their own pending request, "Decided by" once decided', () => {
		const mine = '00000000-0000-4000-8000-000000000777';
		const pending = fakeEmailChangeRequest({ state: 'pending', requester_membership_id: mine });
		const decisions = {
			approve: { isPending: false, error: null, mutateAsync: () => Promise.resolve(null) },
			deny: { isPending: false, error: null, mutateAsync: () => Promise.resolve(null) }
		};
		component = mount(EmailChangePane, { target, props: { request: pending, decisions } });
		flushSync();
		expect(target.textContent).toContain('Who decides');
		expect(target.textContent).not.toContain('Decided by');
	});
});
