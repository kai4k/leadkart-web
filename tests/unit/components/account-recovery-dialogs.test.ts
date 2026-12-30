/**
 * An admin recovers someone's account (ADR 0078). The reset answers a temporary password ONCE: it is shown in the
 * dialog with a way to copy it and a hand-over line, and it is gone when the dialog closes or opens again, never in
 * storage or a toast. The email change sends the typed address and says Go's refusal in the form.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { reactiveProps } from '../helpers/reactive-props.svelte.ts';
import { fake } from '../../support/fake/vitest.ts';
import {
	ReactivateUserResponse,
	TemporaryPasswordResponse
} from '../../../src/lib/api/generated/openapi-zod.ts';
import { ApiError } from '#lib/api/api-errors.ts';
import { releaseLeaveGuards } from '#lib/hooks/use-leave-guard.svelte.ts';
import ResetPasswordDialog from '#lib/features/account-recovery/components/ResetPasswordDialog.svelte';
import ChangeEmailDialog from '#lib/features/account-recovery/components/ChangeEmailDialog.svelte';

const h = vi.hoisted(() => ({ toast: vi.fn() }));
vi.mock('$app/navigation', () => ({ beforeNavigate: vi.fn() }));
vi.mock('#lib/components/ui/index.ts', async (original) => ({
	...(await original<Record<string, unknown>>()),
	toast: Object.assign(h.toast, { success: vi.fn(), error: vi.fn(), info: h.toast })
}));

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
		const answer = fake(TemporaryPasswordResponse, { temporary_password: 'Tmp-Reset-Value-456' });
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

// LeadKart staff reset a person's password per company (ADR 0079 amendment, 2026-12-09: a login is (company, email))
describe("ResetPasswordDialog with the person's companies", () => {
	const ACME = { id: '00000000-0000-4000-8000-000000000001', name: 'Acme Pharma' };
	const BETA = { id: '00000000-0000-4000-8000-000000000002', name: 'Beta Labs' };
	// each checkbox is named by its own visible <label for> (CheckboxGroup)
	const box = (name: string) => {
		const label = [...document.querySelectorAll('label')].find(
			(l) => l.textContent?.trim() === name
		);
		return label
			? document.querySelector<HTMLButtonElement>(`[role="checkbox"]#${CSS.escape(label.htmlFor)}`)
			: null;
	};
	function setup(companies?: { id: string; name: string }[]) {
		const answer = fake(TemporaryPasswordResponse, { temporary_password: 'Tmp-Staff-Value-321' });
		const mutation = { mutateAsync: vi.fn().mockResolvedValue(answer), reset: vi.fn() };
		component = mount(ResetPasswordDialog, {
			target,
			props: reactiveProps({
				open: true,
				onOpenChange,
				id: 'p-1',
				name: 'Ravi Kumar',
				mutation,
				companies
			})
		});
		flushSync();
		return { mutation };
	}

	it('lists the companies, every one ticked, and resets them all by default', async () => {
		const { mutation } = setup([ACME, BETA]);
		expect(box('Acme Pharma')?.getAttribute('aria-checked')).toBe('true');
		expect(box('Beta Labs')?.getAttribute('aria-checked')).toBe('true');
		submit('reset-password-form');
		await until(() => expect(secret()).not.toBeNull());
		expect(mutation.mutateAsync).toHaveBeenCalledExactlyOnceWith({
			id: 'p-1',
			membershipIds: [ACME.id, BETA.id]
		});
	});

	it('resets only the ticked companies', async () => {
		const { mutation } = setup([ACME, BETA]);
		box('Beta Labs')!.click();
		flushSync();
		expect(box('Beta Labs')?.getAttribute('aria-checked')).toBe('false');
		submit('reset-password-form');
		await until(() => expect(secret()).not.toBeNull());
		expect(mutation.mutateAsync).toHaveBeenCalledExactlyOnceWith({
			id: 'p-1',
			membershipIds: [ACME.id]
		});
	});

	it('refuses with no company ticked, without calling Go', async () => {
		const { mutation } = setup([ACME, BETA]);
		box('Acme Pharma')!.click();
		box('Beta Labs')!.click();
		flushSync();
		submit('reset-password-form');
		await until(() => expect(text()).toContain('Tick at least one company.'));
		expect(mutation.mutateAsync).not.toHaveBeenCalled();
	});

	it("a company admin's reset (no companies handed in) lists none and resets their own company", async () => {
		const { mutation } = setup();
		expect(document.querySelector('[role="checkbox"]')).toBeNull();
		submit('reset-password-form');
		await until(() => expect(secret()).not.toBeNull());
		expect(mutation.mutateAsync).toHaveBeenCalledExactlyOnceWith({ id: 'p-1' });
	});
});

// re-review 2 RR2-C1: reactivation issues a temporary password like the reset: the SAME dialog, another mode
describe('ResetPasswordDialog in reactivate mode', () => {
	function setup(mutateAsync = vi.fn().mockResolvedValue(fake(TemporaryPasswordResponse))) {
		const mutation = { mutateAsync, reset: vi.fn() };
		const props = reactiveProps({
			open: true,
			onOpenChange,
			id: 'm-1',
			name: 'Ravi Kumar',
			mode: 'reactivate' as const,
			mutation
		});
		component = mount(ResetPasswordDialog, { target, props });
		flushSync();
		return { mutation, props };
	}

	it('asks first in its own words, then shows the temporary password once, with 24 hours and the phone line', async () => {
		const answer = fake(TemporaryPasswordResponse, { temporary_password: 'Tmp-Secret-Value-123' });
		const { mutation } = setup(vi.fn().mockResolvedValue(answer));
		expect(text()).toContain('Reactivate Ravi Kumar');
		expect(text()).not.toContain('Reset Ravi Kumar');
		expect(text()).toContain('24 hours');
		expect(document.querySelector('#reactivate-member-form')).not.toBeNull();
		expect(button('Reactivate')).toBeDefined();
		expect(text()).not.toContain(answer.temporary_password);
		submit('reactivate-member-form');
		await until(() => expect(secret()).not.toBeNull());
		expect(mutation.mutateAsync).toHaveBeenCalledExactlyOnceWith({ id: 'm-1' });
		expect(secret()?.textContent).toBe(answer.temporary_password);
		expect(secret()?.closest('[role="status"]')).not.toBeNull();
		expect(text()).toContain('by phone');
		expect(text()).toContain('24 hours');
		expect(text()).toContain('It cannot be shown again');
		// never in storage, the address or a toast
		expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain(
			answer.temporary_password
		);
		expect(location.href).not.toContain(answer.temporary_password);
		expect(h.toast).not.toHaveBeenCalled();
	});

	// a login is (company, email) (ADR 0079 amendment, 2026-12-09): every reactivated member gets this company's own
	it('every reactivated member gets a temporary password: nothing is said about another company', async () => {
		const answer = fake(ReactivateUserResponse, { temporary_password: 'Tmp-Back-Value-789' });
		setup(vi.fn().mockResolvedValue(answer));
		expect(text()).not.toContain('another company');
		expect(text()).not.toContain('existing password');
		submit('reactivate-member-form');
		await until(() => expect(secret()?.textContent).toBe('Tmp-Back-Value-789'));
		expect(text()).not.toContain('existing password');
	});

	it('drops the password when the dialog closes and opens again', async () => {
		const answer = fake(TemporaryPasswordResponse, { temporary_password: 'Tmp-Secret-Value-123' });
		const { props } = setup(vi.fn().mockResolvedValue(answer));
		submit('reactivate-member-form');
		await until(() => expect(text()).toContain(answer.temporary_password));
		props.open = false;
		flushSync();
		props.open = true;
		flushSync();
		expect(text()).not.toContain(answer.temporary_password);
	});

	// Go's refusals, each said in its own line from the code (never Go's text); the dialog stays open and shows no password
	it.each([
		[409, 'user_not_left', undefined, 'This member is switched off. Activate them instead.'],
		[409, 'person_memberships_changing', undefined, 'Try again in a moment'],
		[403, 'staff_authority_required', undefined, 'Only LeadKart staff can do this for this person'],
		[403, 'admin_tier_required', undefined, 'Only the Company Owner and Administrators'],
		[403, 'impersonation_not_allowed', undefined, 'Not available during an impersonation session'],
		[429, 'rate_limited', '120', 'Try again in 120 seconds'],
		[503, 'service_busy', undefined, 'The service is busy']
	])('%i %s is said in the dialog', async (status, code, retryAfter, line) => {
		setup(
			vi.fn().mockRejectedValue(
				ApiError.fromResponse(
					new Response(null, {
						status,
						headers: retryAfter ? { 'retry-after': retryAfter } : undefined
					}),
					{ error: code, message: 'GO TEXT' }
				)
			)
		);
		submit('reactivate-member-form');
		await until(() => expect(document.querySelector('[role="alert"]')).not.toBeNull());
		expect(text()).toContain(line);
		expect(text()).not.toContain('GO TEXT');
		expect(secret()).toBeNull();
		expect(onOpenChange).not.toHaveBeenCalled();
	});

	// the member was brought back meanwhile: nothing was issued; the lists are re-read by the mutation, the dialog closes
	it('409 user_already_active closes the dialog with a neutral toast, never an error', async () => {
		setup(
			vi.fn().mockRejectedValue(
				ApiError.fromResponse(new Response(null, { status: 409 }), {
					error: 'user_already_active'
				})
			)
		);
		submit('reactivate-member-form');
		await until(() => expect(onOpenChange).toHaveBeenCalledWith(false));
		expect(h.toast).toHaveBeenCalledExactlyOnceWith('This member is already active.');
		expect(document.querySelector('[role="alert"]')).toBeNull();
		expect(secret()).toBeNull();
	});
});

// the calm close is the reactivation's own refusal (its COPY row), never the reset's
describe('ResetPasswordDialog in reset mode', () => {
	it('409 user_already_active is an ordinary refusal: said in the dialog, which stays open', async () => {
		const mutation = {
			mutateAsync: vi.fn().mockRejectedValue(
				ApiError.fromResponse(new Response(null, { status: 409 }), {
					error: 'user_already_active'
				})
			),
			reset: vi.fn()
		};
		component = mount(ResetPasswordDialog, {
			target,
			props: reactiveProps({ open: true, onOpenChange, id: 'm-1', name: 'Ravi Kumar', mutation })
		});
		flushSync();
		submit('reset-password-form');
		await until(() => expect(document.querySelector('[role="alert"]')).not.toBeNull());
		expect(onOpenChange).not.toHaveBeenCalled();
		expect(h.toast).not.toHaveBeenCalled();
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
				reach: 'company' as const,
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
			props: reactiveProps({
				open: true,
				onOpenChange,
				id: 'm-1',
				name: 'Ravi Kumar',
				reach: 'company' as const,
				mutation
			})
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

	// owner (b), 2026-12-10: an address current in another company is refused; a move that met another write is retryable.
	// Go names the field of email_taken (`errors.email`), so the line sits on the field (lane W9 review I-1)
	it.each([
		[
			'email_taken',
			{ email: ['email_taken'] },
			'That email address is already in use, in this company or another.'
		],
		['write_conflict', undefined, 'Someone else changed this at the same moment. Try again.']
	])("409 %s is said in the dialog, never Go's text", async (code, errors, line) => {
		const mutation = {
			mutateAsync: vi.fn().mockRejectedValue(
				ApiError.fromResponse(new Response(null, { status: 409 }), {
					error: code,
					message: 'GO TEXT',
					...(errors && { errors })
				})
			),
			reset: vi.fn()
		};
		component = mount(ChangeEmailDialog, {
			target,
			props: reactiveProps({
				open: true,
				onOpenChange,
				id: 'm-1',
				name: 'Ravi Kumar',
				reach: 'company' as const,
				mutation
			})
		});
		flushSync();
		const input = document.querySelector<HTMLInputElement>('input[name="email"]')!;
		input.value = 'taken@example.in';
		input.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
		submit('change-email-form');
		await until(() => expect(text()).toContain(line));
		expect(text()).not.toContain('GO TEXT');
		expect(onOpenChange).not.toHaveBeenCalled();
	});

	// a login is (company, email): a company's change reaches this company only; staff's person rename reaches every one
	it.each([
		[
			'company',
			'is signed out of this company. Their other companies keep the old address.',
			'everywhere'
		],
		['person', 'is signed out everywhere.', 'this company']
	] as const)('says what a %s change reaches', (reach, says, never) => {
		component = mount(ChangeEmailDialog, {
			target,
			props: reactiveProps({
				open: true,
				onOpenChange,
				id: 'm-1',
				name: 'Ravi Kumar',
				reach,
				mutation: { mutateAsync: vi.fn(), reset: vi.fn() }
			})
		});
		flushSync();
		expect(text()).toContain(`Ravi Kumar ${says}`);
		expect(text()).not.toContain(never);
	});
});

// a login is (company, email): a reset or a reactivation ends this company's sessions (staff's: the ticked companies')
describe('ResetPasswordDialog says where the sign-in ends', () => {
	it.each([
		['reset', undefined, 'signed out of this company; their other companies are not touched'],
		['reset', [{ id: 'm-a', name: 'Acme' }], 'signed out of the ticked companies'],
		['reactivate', undefined, 'signed out of this company']
	] as const)('%s with companies %j', (mode, companies, says) => {
		component = mount(ResetPasswordDialog, {
			target,
			props: reactiveProps({
				open: true,
				onOpenChange,
				id: 'm-1',
				name: 'Ravi Kumar',
				mode,
				companies,
				mutation: { mutateAsync: vi.fn(), reset: vi.fn() }
			})
		});
		flushSync();
		expect(text()).toContain(says);
		expect(text()).not.toContain('every device');
	});
});
