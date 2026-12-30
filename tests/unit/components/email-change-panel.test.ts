/**
 * The member's own email change on Account → Security (ADR 0078): the request that waits, who decides it (named in
 * the sentence, "LeadKart support" with its capitals), and a failed Withdraw says why (the mutation skips the toast
 * while this panel watches it, so the panel must show the failure).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';

const h = vi.hoisted(() => ({
	pending: undefined as unknown,
	withdrawError: null as Error | null,
	withdrawn: [] as unknown[]
}));

vi.mock('#lib/features/email-change-requests/queries.ts', () => ({
	myPendingEmailChangeQuery: () => ({
		get data() {
			return h.pending;
		}
	}),
	withdrawEmailChangeMutation: () => ({
		isPending: false,
		get error() {
			return h.withdrawError;
		},
		mutate: (v: unknown) => h.withdrawn.push(v)
	})
}));
vi.mock(
	'#lib/features/email-change-requests/components/RequestEmailChangeSheet.svelte',
	async () => ({
		default: (await import('../stubs/Empty.svelte')).default
	})
);
vi.mock('$app/paths', async () => ({
	resolve: (await import('../helpers/kit-resolve.ts')).fillRoute
}));

import { ApiError } from '#lib/api/api-errors.ts';
import EmailChangePanel from '#lib/features/email-change-requests/components/EmailChangePanel.svelte';
import { fakeEmailChangeRequest } from '../../support/fake/vitest.ts';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	h.pending = undefined;
	h.withdrawError = null;
	h.withdrawn = [];
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});
const open = () => {
	component = mount(EmailChangePanel, { target });
	flushSync();
};
const button = (label: string) =>
	[...target.querySelectorAll('button, a')].find((b) => b.textContent?.trim() === label);

describe('EmailChangePanel', () => {
	it('names who decides in a sentence without lowercasing a brand name', () => {
		h.pending = fakeEmailChangeRequest({ state: 'pending', approver: 'platform' });
		open();
		const text = () => (target.textContent ?? '').replace(/\s+/g, ' ');
		expect(text()).toContain('waiting for a decision from LeadKart support.');
		h.pending = fakeEmailChangeRequest({ state: 'pending', approver: 'company' });
		unmount(component!);
		open();
		expect(text()).toContain('from your company admin.');
	});

	it('Withdraw sends the request id; a failure is said in the panel, not swallowed', () => {
		const request = fakeEmailChangeRequest({ state: 'pending', approver: 'company' });
		h.pending = request;
		open();
		expect(target.querySelector('[data-testid="email-change-withdraw-error"]')).toBeNull();
		(button('Withdraw request') as HTMLButtonElement).click();
		expect(h.withdrawn).toEqual([{ id: request.id }]);
		h.withdrawError = ApiError.fromResponse(new Response(null, { status: 409 }), {
			error: 'email_change_request_not_pending'
		});
		unmount(component!);
		open();
		expect(
			target.querySelector('[data-testid="email-change-withdraw-error"]')?.textContent
		).toMatch(/decided|no longer/);
	});

	it('the way to ask is secondary: one primary button per view on Account → Security', () => {
		open();
		const ask = button('Request email change') as HTMLButtonElement;
		expect(ask).toBeDefined();
		expect(ask.className).not.toMatch(/\bbg-primary\b/);
	});
});
