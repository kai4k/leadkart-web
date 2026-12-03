/**
 * An admin recovers someone's account (ADR 0078). The reset answers a temporary password ONCE: it is shown in the
 * dialog with a way to copy it and a hand-over line, and it is gone when the dialog closes or opens again, never in
 * storage or a toast. The email change sends the typed address and says Go's refusal in the form.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { reactiveProps } from '../helpers/reactive-props.svelte.ts';
import { fake } from '../../support/fake/vitest.ts';
import { TemporaryPasswordResponse } from '../../../src/lib/api/generated/openapi-zod.ts';
import { ApiError } from '#lib/api/errors.ts';
import { releaseLeaveGuards } from '#lib/hooks/use-leave-guard.svelte.ts';
import ResetPasswordDialog from '#lib/features/account-recovery/components/ResetPasswordDialog.svelte';
import ChangeEmailDialog from '#lib/features/account-recovery/components/ChangeEmailDialog.svelte';

vi.mock('$app/navigation', () => ({ beforeNavigate: vi.fn() }));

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
const button = (label: string) =>
	[...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === label);
const submit = (id: string) => document.querySelector<HTMLFormElement>(`#${id}`)!.requestSubmit();
/** wait for what the page shows (never for a fixed time): flush Svelte, then expect */
const until = (expectation: () => void) =>
	vi.waitFor(() => {
		flushSync();
		expectation();
	});
const secret = () => document.querySelector('[data-testid="temporary-password"]');

describe('ResetPasswordDialog', () => {
	function setup() {
		const answer = fake(TemporaryPasswordResponse);
		const mutation = { mutateAsync: vi.fn().mockResolvedValue(answer), reset: vi.fn() };
		const props = reactiveProps({
			open: true,
			onOpenChange,
			id: 'm-1',
			name: 'Ravi Kumar',
			mutation
		});
		component = mount(ResetPasswordDialog, { target, props });
		flushSync();
		return { answer, mutation, props };
	}

	it('asks first, then shows the temporary password once with a copy button and the phone hand-over line', async () => {
		const { answer, mutation } = setup();
		expect(text()).toContain("Reset Ravi Kumar's password");
		expect(text()).not.toContain(answer.temporary_password);
		// the person has 24 hours to sign in with it: said before and after the reset
		expect(text()).toContain('24 hours');
		submit('reset-password-form');
		await until(() => expect(secret()).not.toBeNull());
		expect(text()).toContain('24 hours');
		expect(mutation.mutateAsync).toHaveBeenCalledOnce();
		expect(secret()?.textContent).toBe(answer.temporary_password);
		expect(text()).toContain('by phone');
		expect(document.querySelector('[aria-label="Copy temporary password"]')).not.toBeNull();
		expect(text()).toContain('It cannot be shown again');
	});

	it('announces the password when it replaces the form (a live status region around it)', async () => {
		setup();
		submit('reset-password-form');
		await until(() => expect(secret()).not.toBeNull());
		expect(secret()?.closest('[role="status"]')).not.toBeNull();
	});

	it('drops the password when the dialog closes and does not show it again on reopening', async () => {
		const { answer, props } = setup();
		submit('reset-password-form');
		await until(() => expect(text()).toContain(answer.temporary_password));
		props.open = false;
		flushSync();
		props.open = true;
		flushSync();
		expect(text()).not.toContain(answer.temporary_password);
		expect(button('Reset password')).toBeDefined();
	});

	it('keeps the password out of web storage and the page URL', async () => {
		const { answer } = setup();
		submit('reset-password-form');
		await until(() => expect(text()).toContain(answer.temporary_password));
		expect(JSON.stringify({ ...localStorage })).not.toContain(answer.temporary_password);
		expect(JSON.stringify({ ...sessionStorage })).not.toContain(answer.temporary_password);
		expect(location.href).not.toContain(answer.temporary_password);
	});

	it('says Go refusal in the dialog and shows no password', async () => {
		const mutation = {
			mutateAsync: vi.fn().mockRejectedValue(new ApiError(403, undefined, 'insufficient_rank')),
			reset: vi.fn()
		};
		component = mount(ResetPasswordDialog, {
			target,
			props: reactiveProps({ open: true, onOpenChange, id: 'm-1', name: 'Ravi Kumar', mutation })
		});
		flushSync();
		submit('reset-password-form');
		await until(() => expect(document.querySelector('[role="alert"]')).not.toBeNull());
		expect(secret()).toBeNull();
	});
});

describe('ChangeEmailDialog', () => {
	it('sends the typed address, trimmed', async () => {
		const mutation = { mutateAsync: vi.fn().mockResolvedValue(null), reset: vi.fn() };
		component = mount(ChangeEmailDialog, {
			target,
			props: reactiveProps({
				open: true,
				onOpenChange,
				id: 'm-1',
				name: 'Ravi Kumar',
				currentEmail: 'old@example.in',
				mutation
			})
		});
		flushSync();
		expect(text()).toContain('old@example.in');
		const input = document.querySelector<HTMLInputElement>('input[name="email"]')!;
		input.value = '  new@example.in ';
		input.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
		submit('change-email-form');
		await until(() =>
			expect(mutation.mutateAsync).toHaveBeenCalledWith({ id: 'm-1', email: 'new@example.in' })
		);
	});

	it('refuses an address that is not one without calling Go', async () => {
		const mutation = { mutateAsync: vi.fn(), reset: vi.fn() };
		component = mount(ChangeEmailDialog, {
			target,
			props: reactiveProps({ open: true, onOpenChange, id: 'm-1', name: 'Ravi Kumar', mutation })
		});
		flushSync();
		const input = document.querySelector<HTMLInputElement>('input[name="email"]')!;
		input.value = 'nope';
		input.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
		submit('change-email-form');
		// the form says why, and Go is never asked
		await until(() => expect(document.querySelector('[aria-invalid="true"]')).not.toBeNull());
		expect(mutation.mutateAsync).not.toHaveBeenCalled();
	});
});
