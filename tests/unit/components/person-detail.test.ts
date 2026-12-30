/**
 * PersonDetail: a membership names its company off the row (RW3-1); one Go did not name says "Unknown company" and
 * keeps the id in a chip, never as its title (RW3-M7). The password reset lists the companies it reaches, so it is held
 * until they are known (review M-1).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import type { QueryClient } from '@tanstack/svelte-query';

// the memberships answer: `ok` (default), still `pending`, or `failed`
const m = vi.hoisted(() => ({
	state: 'ok' as 'ok' | 'pending' | 'failed',
	me: 'someone-else',
	superUser: false,
	// the company of the second membership: the operator's own (`U(700)`) makes the person LeadKart staff
	otherTenant: '',
	reset: vi.fn(),
	stepUp: vi.fn(),
	qc: undefined as unknown as QueryClient
}));
// the dialog's "Confirm it's you" is the real createStepUp: a real mutation on a real client, Go's call faked
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => m.qc,
		{},
		{ swallowRejections: true }
	)
);
vi.mock('#lib/features/auth/api.ts', () => ({ stepUp: m.stepUp }));
vi.mock('#lib/features/auth/api', () => ({ stepUp: m.stepUp }));
vi.mock('#lib/api/capabilities-refresh.ts', () => ({
	refreshCapabilities: () => Promise.resolve()
}));
const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
vi.mock('#lib/features/operator/people/queries.ts', () => ({
	personDetailQuery: () => ({
		data: {
			id: U(1),
			email: 'asha@sunrisepharma.in',
			first_name: 'Asha',
			last_name: 'Rao',
			is_active: true,
			is_globally_suspended: false,
			mfa_enrolled: true
		},
		isPending: false,
		isError: false,
		error: null
	}),
	personMembershipsQuery: () => ({
		isPending: m.state === 'pending',
		isError: m.state === 'failed',
		isSuccess: m.state === 'ok',
		data:
			m.state !== 'ok'
				? undefined
				: {
						memberships: [
							{
								membership_id: U(10),
								tenant_id: U(500),
								tenant_display_name: 'Sunrise Pharma',
								tenant_slug: 'sunrise',
								status: 'active'
							},
							{ membership_id: U(11), tenant_id: m.otherTenant || U(999), status: 'active' }
						]
					}
	}),
	liftGlobalSuspensionMutation: () => ({ isPending: false, mutate: vi.fn() }),
	resetPersonMfaMutation: () => ({ isPending: false, mutateAsync: m.reset }),
	personRecovery: {
		change: vi.fn(),
		reset: vi.fn(),
		detail: (id: string) => ['persons', 'detail', id],
		lists: () => []
	}
}));
vi.mock('#lib/features/account-recovery/queries.ts', () => ({
	changeEmailMutation: () => ({ isPending: false, mutateAsync: vi.fn(), reset: vi.fn() }),
	resetPasswordMutation: () => ({ isPending: false, mutateAsync: vi.fn(), reset: vi.fn() })
}));
// LeadKart staff with platform.users.manage, looking at someone else: the credential actions are offered
vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: {
		can: () => true,
		get principal() {
			return { personId: m.me, tenantId: U(700) };
		},
		get capabilities() {
			return { is_super_user: m.superUser };
		}
	}
}));
vi.mock('#lib/features/operator/scope/index.ts', () => ({
	createEnterScope: () => ({ entering: null, start: () => true, dialog: { open: false } })
}));
vi.mock('#lib/features/operator/scope/operator-scope-screens.ts', async () => ({
	EnterScopeDialog: (await import('../stubs/Empty.svelte')).default
}));
vi.mock('#lib/features/operator/people/components/GlobalSuspendDialog.svelte', async () => ({
	default: (await import('../stubs/Empty.svelte')).default
}));
vi.mock('#lib/components/ui/index.ts', async (importOriginal) => {
	const empty = (await import('../stubs/Empty.svelte')).default;
	return {
		...(await importOriginal<Record<string, unknown>>()),
		CopyButton: empty,
		Tooltip: Object.fromEntries(['Root', 'Trigger', 'Content', 'Provider'].map((n) => [n, empty]))
	};
});
vi.mock('#lib/components/data/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	IdChip: (await import('../stubs/Empty.svelte')).default
}));

vi.mock('$app/state', () => ({
	page: { url: new URL('http://localhost/operator/persons'), state: {}, data: {} }
}));

import { ApiError } from '#lib/api/api-errors.ts';
import { createQueryClient } from '#lib/api/query-client.ts';
import PersonDetail from '#lib/features/operator/people/components/PersonDetail.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
function open() {
	if (component) unmount(component);
	component = mount(PersonDetail, { target, props: { personId: U(1) } });
	flushSync();
}
beforeEach(() => {
	m.state = 'ok';
	m.me = 'someone-else';
	m.superUser = false;
	m.otherTenant = '';
	m.reset.mockReset().mockResolvedValue(null);
	m.stepUp.mockReset().mockResolvedValue(undefined);
	m.qc = createQueryClient();
	target = document.body.appendChild(document.createElement('div'));
	open();
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});

describe('PersonDetail memberships', () => {
	it('names the company the row names (RW3-1) and says "Unknown company" for one Go did not name', () => {
		const titles = [...document.querySelectorAll('li p.font-medium')].map((p) =>
			p.textContent?.trim()
		);
		expect(titles).toEqual(['Sunrise Pharma', 'Unknown company']);
		expect(document.body.textContent).not.toContain(U(999));
		expect(document.body.textContent).toContain('sunrise');
	});

	it('offers "Open tenant" only for a company the row names, and reads no company directory', () => {
		const opens = [...document.querySelectorAll('button[aria-label^="Open tenant"]')].map((b) =>
			b.getAttribute('aria-label')
		);
		expect(opens).toEqual(['Open tenant Sunrise Pharma']);
		expect(document.body.textContent).not.toContain('Some companies could not be named');
	});
});

describe('PersonDetail password reset (review M-1)', () => {
	const reset = () =>
		[...document.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
			b.textContent?.includes('Reset password')
		);

	it('is offered once the companies it lists are known', () => {
		expect(reset()?.disabled).toBe(false);
	});

	it('is held while the companies load: it never resets "every company" with none on screen', () => {
		m.state = 'pending';
		open();
		expect(reset()?.disabled).toBe(true);
	});

	it('is held when the companies failed to load, and says so', () => {
		m.state = 'failed';
		open();
		expect(reset()?.disabled).toBe(true);
		expect(document.body.textContent).toContain('the password reset is held');
	});
});

describe('PersonDetail two-step sign-in reset', () => {
	const action = () =>
		[...document.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
			b.textContent?.includes('Reset two-step sign-in')
		);

	it('Reset two-step sign-in needs a reason and refetches the person', async () => {
		action()!.click();
		flushSync();
		const confirm = () =>
			[...document.querySelectorAll<HTMLButtonElement>('[role="alertdialog"] button')].find(
				(b) => b.textContent?.trim() === 'Reset two-step sign-in'
			)!;
		expect(confirm().disabled).toBe(true);
		const reason = document.querySelector<HTMLTextAreaElement>('textarea[name="reason"]')!;
		reason.value = 'Lost their phone, ticket 4412';
		reason.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
		confirm().click();
		await vi.waitFor(() =>
			expect(m.reset).toHaveBeenCalledWith({ id: U(1), reason: 'Lost their phone, ticket 4412' })
		);
	});

	const confirm = () =>
		[...document.querySelectorAll<HTMLButtonElement>('[role="alertdialog"] button')].find(
			(b) => b.textContent?.trim() === 'Reset two-step sign-in'
		)!;
	const type = (selector: string, value: string) => {
		const field = document.querySelector<HTMLInputElement>(selector)!;
		field.value = value;
		field.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
	};
	const refusal = () =>
		ApiError.fromResponse(new Response(null, { status: 403 }), { error: 'step_up_required' });

	it('a step_up_required refusal asks for the code, then confirms it and resets again', async () => {
		m.reset.mockRejectedValueOnce(refusal());
		action()!.click();
		flushSync();
		type('textarea[name="reason"]', 'Lost their phone, ticket 4412');
		confirm().click();
		await vi.waitFor(() =>
			expect(document.querySelector('input[name="step_up_code"]')).not.toBeNull()
		);
		const dialog = () => document.querySelector('[role="alertdialog"]')!.textContent;
		expect(dialog()).not.toContain('You cannot reset');
		expect(dialog()).not.toContain('was not reset');
		await vi.waitFor(() => expect(confirm().disabled).toBe(false));
		type('input[name="step_up_code"]', '123456');
		confirm().click();
		await vi.waitFor(() => expect(m.reset).toHaveBeenCalledTimes(2));
		expect(m.stepUp).toHaveBeenCalledWith('123456');
		expect(m.stepUp.mock.invocationCallOrder[0]).toBeLessThan(m.reset.mock.invocationCallOrder[1]!);
	});

	it("another staff member's factor is offered to a super user only (Go: insufficient_rank)", () => {
		m.otherTenant = U(700);
		open();
		expect(action()).toBeUndefined();
		m.superUser = true;
		open();
		expect(action()).toBeDefined();
	});

	it('is not offered before the companies say who is staff, except to a super user', () => {
		m.state = 'pending';
		open();
		expect(action()).toBeUndefined();
		m.superUser = true;
		open();
		expect(action()).toBeDefined();
	});

	it('the reset action is hidden on oneself', () => {
		expect(action()).toBeDefined();
		m.me = U(1);
		open();
		expect(action()).toBeUndefined();
	});
});
