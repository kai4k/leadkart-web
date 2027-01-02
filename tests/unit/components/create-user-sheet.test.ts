/**
 * Add user: the password hint is the policy of the company the password is FOR. A company admin adds into their
 * own company (their capabilities policy); an operator acting in a tenant scope adds into the SCOPED company
 * (Go user_create.go uses the target company's effective policy), whose policy the scope's tenant read carries.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount, type ComponentProps } from 'svelte';
import type { QueryClient } from '@tanstack/svelte-query';

const h = vi.hoisted(() => ({
	qc: undefined as unknown as QueryClient,
	capabilities: undefined as unknown,
	/** The active members Go lists: who the new member may report to. */
	roster: [] as unknown[]
}));
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc,
		{
			createQuery: () => ({
				get data() {
					return { items: h.roster, has_more: false };
				},
				isPending: false
			})
		}
	)
);
vi.mock('$app/navigation', () => ({ beforeNavigate: vi.fn(), invalidate: vi.fn() }));
vi.mock('#lib/api/capabilities-refresh.ts', () => ({ refreshCapabilities: vi.fn() }));
vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: {
		get capabilities() {
			return h.capabilities;
		}
	}
}));
const gw = vi.hoisted(() => ({ createUser: vi.fn() }));
vi.mock('#lib/features/users/api.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	...gw
}));
vi.mock('#lib/features/users/api', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	...gw
}));

import en from '#lib/i18n/locales/en.json';
import { ApiError, ValidationError } from '#lib/api/api-errors.ts';
import { holdersIn, reachablePath } from '../helpers/reachable.ts';
import { reactiveProps } from '../helpers/reactive-props.svelte.ts';
import { createQueryClient } from '#lib/api/query-client.ts';
import CreateUserDrawer from '#lib/features/users/components/CreateUserDrawer.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
const onOpenChange = vi.fn();

beforeEach(() => {
	vi.clearAllMocks();
	h.qc = createQueryClient();
	vi.spyOn(h.qc, 'invalidateQueries').mockResolvedValue(undefined);
	target = document.body.appendChild(document.createElement('div'));
	h.capabilities = {
		password_policy: {
			min_length: 12,
			requires_uppercase: true,
			requires_lowercase: false,
			requires_digit: false,
			requires_symbol: false
		}
	};
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});

const mountDrawer = (extra: Partial<ComponentProps<typeof CreateUserDrawer>> = {}) => {
	const props = reactiveProps<ComponentProps<typeof CreateUserDrawer>>({
		open: true,
		onOpenChange,
		...extra
	});
	component = mount(CreateUserDrawer, { target, props });
	flushSync();
	return props;
};

describe('Add user password hint', () => {
	it('in the caller’s own company it is the caller’s capabilities policy', () => {
		mountDrawer();
		expect(document.body.textContent).toContain(
			'At least 12 characters, with an uppercase letter.'
		);
	});

	it('for an operator in a tenant scope it is the SCOPED company’s policy, not the operator’s own', () => {
		mountDrawer({
			passwordPolicy: {
				min_length: 9,
				requires_uppercase: false,
				requires_lowercase: true,
				requires_digit: true,
				requires_symbol: false
			}
		});
		const text = document.body.textContent ?? '';
		expect(text).toContain('At least 9 characters, with a lowercase letter and a digit.');
		expect(text).not.toContain('At least 12 characters');
	});
});

describe('Add user: the optional "Reports to" (ADR 0076 G4d)', () => {
	const BOSS = '00000000-0000-4000-8000-0000000000b0';
	const fill = (name: string, value: string) => {
		const el = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[name="${name}"]`)!;
		el.value = value;
		el.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
	};
	const fillRequired = () => {
		fill('email', 'new@example.com');
		fill('first_name', 'Asha');
		fill('last_name', 'Rao');
		fill('password', 'Str0ng-Passw0rd!');
	};
	const submit = () => {
		document.querySelector<HTMLFormElement>('#create-user-form')!.requestSubmit();
		flushSync();
	};
	beforeEach(() => {
		h.roster = [
			{
				membership_id: BOSS,
				first_name: 'Boss',
				last_name: 'Person',
				email: 'b@x.test',
				status: 'active'
			}
		];
	});

	// jsdom has no scrollIntoView; bits Command scrolls the highlighted item into view
	beforeAll(() => {
		Element.prototype.scrollIntoView = vi.fn();
	});
	// the form's one typeahead
	const openReportsTo = async () => {
		document.querySelector<HTMLButtonElement>('button[role="combobox"]')!.click();
		flushSync();
		await vi.waitFor(() => expect(document.querySelector('[role="option"]')).not.toBeNull());
	};

	it('is a typeahead over the directory, not the whole company read into a list (RW3-M4)', async () => {
		mountDrawer();
		expect(document.querySelector('select[name="manager_id"]')).toBeNull();
		await openReportsTo();
		expect(
			[...document.querySelectorAll('[role="option"]')].map((o) => o.textContent?.trim())
		).toEqual(['Boss Person']);
	});

	it('sends no manager when none is picked', async () => {
		gw.createUser.mockResolvedValue(null);
		mountDrawer();
		expect(document.querySelector('[name="manager_reason"]')).toBeNull();
		fillRequired();
		submit();
		await vi.waitFor(() => expect(gw.createUser).toHaveBeenCalledTimes(1));
		const sent = gw.createUser.mock.calls[0]![0] as Record<string, unknown>;
		// a blank choice: the gateway (tested on its own) leaves it out of the body
		expect(sent.manager_id || undefined).toBeUndefined();
		expect(sent.manager_reason || undefined).toBeUndefined();
	});

	it('a picked manager and the reason travel with the new member', async () => {
		gw.createUser.mockResolvedValue(null);
		mountDrawer();
		await openReportsTo();
		document.querySelector<HTMLElement>('[role="option"]')!.click();
		flushSync();
		fillRequired();
		fill('manager_reason', 'Joins the north team');
		submit();
		await vi.waitFor(() => expect(gw.createUser).toHaveBeenCalledTimes(1));
		expect(gw.createUser.mock.calls[0]![0]).toMatchObject({
			manager_id: BOSS,
			manager_reason: 'Joins the north team'
		});
	});
});

describe('Add user: the typed password does not outlive the request', () => {
	const PASSWORD = 'Str0ng-Passw0rd!';
	const fill = (name: string, value: string) => {
		const el = document.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;
		el.value = value;
		el.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
	};

	// Go answers a create the caller cannot read with 201 { id } or 204: the member WAS added
	it.each([
		['204', null],
		['201 { id }', { id: '00000000-0000-4000-8000-000000000002' }]
	])(
		'a create answered %s still says "Member added" and claims nothing about the identity',
		async (_n, answer) => {
			gw.createUser.mockResolvedValue(answer);
			mountDrawer();
			fill('email', 'new@example.com');
			fill('first_name', 'Asha');
			fill('last_name', 'Rao');
			fill('password', PASSWORD);
			document.querySelector<HTMLFormElement>('#create-user-form')!.requestSubmit();
			flushSync();
			await vi.waitFor(() => expect(document.body.textContent).toContain('Member added'));
			expect(document.body.textContent).not.toContain('A new identity was created.');
			expect(document.body.textContent).not.toContain('already had a LeadKart identity');
		}
	);

	// a login is (company, email): the typed password is this company's login, whoever the person is elsewhere
	it.each([
		['the member', { membership_id: 'm1' }],
		['204', null],
		['201 { id }', { id: '00000000-0000-4000-8000-000000000002' }]
	])(
		'answered with %s, the panel says the typed password signs in here and nothing about other companies',
		async (_n, answer) => {
			gw.createUser.mockResolvedValue(answer);
			mountDrawer();
			fill('email', 'new@example.com');
			fill('first_name', 'Asha');
			fill('last_name', 'Rao');
			fill('password', PASSWORD);
			document.querySelector<HTMLFormElement>('#create-user-form')!.requestSubmit();
			flushSync();
			await vi.waitFor(() => expect(document.body.textContent).toContain('Member added'));
			expect(document.body.textContent).toContain(
				'They sign in to your company with the temporary password you set.'
			);
			expect(document.body.textContent).not.toContain('another company');
		}
	);

	it('after the request settles the cache entry holds nothing from which the password can be obtained', async () => {
		gw.createUser.mockResolvedValue({ membership_id: 'm1' });
		mountDrawer();
		fill('email', 'new@example.com');
		fill('first_name', 'Asha');
		fill('last_name', 'Rao');
		fill('password', PASSWORD);
		document.querySelector<HTMLFormElement>('#create-user-form')!.requestSubmit();
		flushSync();
		await vi.waitFor(() => expect(gw.createUser).toHaveBeenCalledTimes(1));
		expect(gw.createUser.mock.calls[0]![0]).toMatchObject({ password: PASSWORD });
		await vi.waitFor(() => expect(document.body.textContent).toContain('Member added'));
		const entries = h.qc.getMutationCache().getAll();
		expect(entries.length).toBeGreaterThan(0);
		for (const m of entries) {
			expect(reachablePath(m, PASSWORD), 'a path from the cache entry to the password').toBeNull();
			const holders = holdersIn(m.state.variables);
			expect(holders.length).toBe(1);
			expect(() => holders[0]!.take(), 'reading the holder again yields nothing').toThrow();
		}
		expect(document.body.textContent).not.toContain(PASSWORD);
	});

	it('says the initial password works for 24 hours (re-review 2 RR2-M6)', () => {
		mountDrawer();
		expect(document.body.textContent).toContain('works for 24 hours');
	});

	// a login is (company, email) (ADR 0079 amendment, 2026-12-09): the typed password is this company's, whoever they are
	it("says nothing about a sign-in to another company: the typed password is always this company's", () => {
		mountDrawer();
		const text = document.body.textContent ?? '';
		expect(text).not.toContain('another LeadKart company');
		expect(text).not.toContain('keep that password');
	});

	// re-review 2 (BFF 5l): the answers POST /users gained; each keyed on Go's code, none shows Go's text
	it.each([
		[409, 'user_already_member', undefined, 'cannot be added again'],
		[409, 'person_memberships_changing', undefined, 'Try again in a moment'],
		// owner decision 3 (2026-12-08, BFF 5p): a LeadKart staff address is never added by a company
		[409, 'staff_email', undefined, 'belongs to LeadKart staff'],
		[403, 'impersonation_not_allowed', undefined, 'Not available during an impersonation session'],
		[429, 'rate_limited', '30', 'Try again in 30 seconds']
	])('%i %s is said in the sheet', async (status, code, retryAfter, line) => {
		gw.createUser.mockRejectedValue(
			ApiError.fromResponse(
				new Response(null, {
					status,
					headers: retryAfter ? { 'retry-after': retryAfter } : undefined
				}),
				{ error: code, message: 'GO TEXT' }
			)
		);
		mountDrawer();
		fill('email', 'new@example.com');
		fill('first_name', 'Aman');
		fill('last_name', 'Verma');
		fill('password', 'Aman@2026x');
		document.querySelector<HTMLFormElement>('#create-user-form')!.requestSubmit();
		flushSync();
		await vi.waitFor(() => expect(document.body.textContent).toContain(line));
		expect(document.body.textContent).not.toContain('GO TEXT');
	});

	// review M7 (BFF 5l: "offer Reactivate on that member"): the drawer hands the caller to the inactive list, where the
	// member pane's own Reactivate lives; only a caller the page says may bring a member back is offered it
	describe('409 user_already_member', () => {
		const MEMBER = '00000000-0000-4000-8000-0000000000c1';
		const submit = () => {
			document.querySelector<HTMLFormElement>('#create-user-form')!.requestSubmit();
			flushSync();
		};
		const returning = async (extra: Partial<ComponentProps<typeof CreateUserDrawer>> = {}) => {
			gw.createUser.mockRejectedValue(
				ApiError.fromResponse(new Response(null, { status: 409 }), {
					error: 'user_already_member',
					membership_id: MEMBER
				})
			);
			mountDrawer(extra);
			fill('email', 'new@example.com');
			fill('first_name', 'Aman');
			fill('last_name', 'Verma');
			fill('password', 'Aman@2026x');
			submit();
			await vi.waitFor(() => {
				flushSync();
				expect(document.querySelector('[role="alert"]')).not.toBeNull();
			});
		};
		const show = () =>
			[...document.querySelectorAll('button')].find(
				(b) => b.textContent?.trim() === 'Find them in Team'
			);

		it('opens the member Go named', async () => {
			const onReturning = vi.fn();
			await returning({ onReturning });
			show()!.click();
			expect(onReturning).toHaveBeenCalledExactlyOnceWith(MEMBER);
		});

		// review N1: the offer follows the error on screen, never a flag left from an earlier refusal
		it('is gone once a later, different line replaces that refusal in the banner', async () => {
			h.roster = [
				{
					membership_id: '00000000-0000-4000-8000-0000000000b0',
					first_name: 'Boss',
					last_name: 'Person',
					email: 'b@x.test',
					status: 'active'
				}
			];
			Element.prototype.scrollIntoView = vi.fn();
			await returning({ onReturning: vi.fn() });
			expect(show()).toBeDefined();
			const refusal = document.querySelector('[role="alert"]')!.textContent;
			// a reason too long for a field the form no longer shows (its manager was cleared): the client check says it in
			// the banner, and no request is made
			document.querySelector<HTMLButtonElement>('button[role="combobox"]')!.click();
			flushSync();
			await vi.waitFor(() => expect(document.querySelector('[role="option"]')).not.toBeNull());
			document.querySelector<HTMLElement>('[role="option"]')!.click();
			flushSync();
			const reason = document.querySelector<HTMLTextAreaElement>(
				'textarea[name="manager_reason"]'
			)!;
			reason.value = 'x'.repeat(501);
			reason.dispatchEvent(new Event('input', { bubbles: true }));
			flushSync();
			document
				.querySelector<HTMLButtonElement>(`button[aria-label="${en.form.combobox.clear}"]`)!
				.click();
			flushSync();
			expect(document.querySelector('[name="manager_reason"]')).toBeNull();
			submit();
			await vi.waitFor(() => {
				flushSync();
				const banner = document.querySelector('[role="alert"]');
				expect(banner).not.toBeNull();
				expect(banner!.textContent).not.toBe(refusal);
			});
			expect(gw.createUser).toHaveBeenCalledOnce();
			expect(show()).toBeUndefined();
		});

		it('promises no action to a caller who may not', async () => {
			await returning();
			expect(show()).toBeUndefined();
			expect(document.body.textContent).not.toContain('Reactivate');
		});

		it('offers nothing for any other refusal', async () => {
			gw.createUser.mockRejectedValue(
				ApiError.fromResponse(new Response(null, { status: 409 }), {
					error: 'person_memberships_changing'
				})
			);
			mountDrawer({ onReturning: vi.fn() });
			fill('email', 'new@example.com');
			fill('first_name', 'Aman');
			fill('last_name', 'Verma');
			fill('password', 'Aman@2026x');
			submit();
			await vi.waitFor(() => {
				flushSync();
				expect(document.querySelector('[role="alert"]')).not.toBeNull();
			});
			expect(show()).toBeUndefined();
		});
	});

	// review PSR-M6: the gateway puts Go's field-less password_breached on `password` (codeOnField); the sheet shows
	// the breached line under the initial-password field, not a generic banner
	it('a breached or common temporary password is that field’s message', async () => {
		gw.createUser.mockRejectedValue(new ValidationError({ password: 'password_breached' }, 422));
		mountDrawer();
		fill('email', 'new@example.com');
		fill('first_name', 'Aman');
		fill('last_name', 'Verma');
		fill('password', 'Aman@2026x');
		document.querySelector<HTMLFormElement>('#create-user-form')!.requestSubmit();
		flushSync();
		await vi.waitFor(() =>
			expect(document.body.textContent).toContain(
				en.account.security.changePassword.errors.breached
			)
		);
		const input = document.querySelector<HTMLInputElement>('input[name="password"]')!;
		expect(input.getAttribute('aria-invalid')).toBe('true');
	});
});

// lane OW: a mobile set as the member is added is admin-set, so customers waiting for it go to the member
describe('Add user: the optional mobile', () => {
	const fill = (name: string, value: string) => {
		const el = document.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;
		el.value = value;
		el.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
	};
	const fillRequired = () => {
		fill('email', 'new@example.com');
		fill('first_name', 'Asha');
		fill('last_name', 'Rao');
		fill('password', 'Str0ng-Passw0rd!');
	};
	const submit = () => {
		document.querySelector<HTMLFormElement>('#create-user-form')!.requestSubmit();
		flushSync();
	};

	it('is typed on the phone keypad and travels with the new member, tidied to +91', async () => {
		gw.createUser.mockResolvedValue(null);
		mountDrawer();
		const mobile = document.querySelector<HTMLInputElement>('input[name="mobile"]')!;
		expect(mobile.type).toBe('tel');
		expect(mobile.required).toBe(false);
		fillRequired();
		fill('mobile', '98765 00001');
		mobile.dispatchEvent(new FocusEvent('blur'));
		flushSync();
		submit();
		await vi.waitFor(() => expect(gw.createUser).toHaveBeenCalledTimes(1));
		expect(gw.createUser.mock.calls[0]![0]).toMatchObject({ mobile: '+919876500001' });
	});

	it('another member’s mobile (409 mobile_taken) is said on the field, keyed on the code', async () => {
		gw.createUser.mockRejectedValue(
			ApiError.fromResponse(new Response(null, { status: 409 }), {
				error: 'mobile_taken',
				message: 'GO TEXT',
				errors: { mobile: ['mobile_taken'] }
			})
		);
		mountDrawer();
		fillRequired();
		fill('mobile', '+919876500001');
		submit();
		await vi.waitFor(() => {
			flushSync();
			const mobile = document.querySelector<HTMLInputElement>('input[name="mobile"]')!;
			expect(mobile.getAttribute('aria-invalid')).toBe('true');
		});
		expect(document.body.textContent).toContain(en.form.errors.mobileTaken);
		expect(document.body.textContent).not.toContain('GO TEXT');
	});
});
