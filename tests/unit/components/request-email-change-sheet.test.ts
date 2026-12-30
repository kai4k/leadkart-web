/**
 * The member's request for another sign-in email (ADR 0078; ADR 0079 amendment fix round 2): an address whose person
 * is current in another company is refused when the request is made (409 email_taken), and the sheet says why in
 * its own words, never Go's, and stays open.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { reactiveProps } from '../helpers/reactive-props.svelte.ts';
import { releaseLeaveGuards } from '#lib/hooks/use-leave-guard.svelte.ts';

const h = vi.hoisted(() => ({ mutateAsync: vi.fn() }));
vi.mock('$app/navigation', () => ({ beforeNavigate: vi.fn() }));
vi.mock('#lib/features/email-change-requests/queries.ts', () => ({
	requestEmailChangeMutation: () => ({
		isPending: false,
		mutateAsync: h.mutateAsync,
		reset: vi.fn()
	})
}));

import { ApiError } from '#lib/api/api-errors.ts';
import RequestEmailChangeSheet from '#lib/features/email-change-requests/components/RequestEmailChangeSheet.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
const onOpenChange = vi.fn();
beforeEach(() => {
	vi.clearAllMocks();
	releaseLeaveGuards(false);
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
	releaseLeaveGuards(false);
});

const text = () => document.body.textContent ?? '';
const until = (expectation: () => void) =>
	vi.waitFor(() => {
		flushSync();
		expectation();
	});
function type(name: string, value: string) {
	const el = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[name="${name}"]`)!;
	el.value = value;
	el.dispatchEvent(new Event('input', { bubbles: true }));
	flushSync();
}

describe('RequestEmailChangeSheet', () => {
	it('an address already in use, here or in another company, is refused when asked, in its own words', async () => {
		h.mutateAsync.mockRejectedValue(
			ApiError.fromResponse(new Response(null, { status: 409 }), {
				error: 'email_taken',
				message: 'GO TEXT',
				errors: { email: ['email_taken'] }
			})
		);
		component = mount(RequestEmailChangeSheet, {
			target,
			props: reactiveProps({ open: true, onOpenChange })
		});
		flushSync();
		type('new_email', 'taken@example.in');
		type('reason', 'My work address changed');
		document.querySelector<HTMLFormElement>('#request-email-change-form')!.requestSubmit();
		await until(() =>
			expect(text()).toContain('That email address is already in use, in this company or another.')
		);
		expect(h.mutateAsync).toHaveBeenCalledOnce();
		expect(text()).not.toContain('GO TEXT');
		expect(onOpenChange).not.toHaveBeenCalledWith(false);
	});
});
