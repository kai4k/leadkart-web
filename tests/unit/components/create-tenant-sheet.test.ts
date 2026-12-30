import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount, type ComponentProps } from 'svelte';
import type { QueryClient } from '@tanstack/svelte-query';
import { ValidationError } from '#lib/api/api-errors.ts';

const h = vi.hoisted(() => ({ qc: undefined as unknown as QueryClient }));
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc
	)
);
vi.mock('$app/navigation', () => ({ beforeNavigate: vi.fn() }));
const toastMock = vi.hoisted(() => ({ success: vi.fn(), warning: vi.fn(), error: vi.fn() }));
vi.mock('#lib/components/ui/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	toast: toastMock
}));
const gw = vi.hoisted(() => ({ registerTenant: vi.fn() }));
vi.mock('#lib/features/operator/tenants/api.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	...gw
}));

import { holdersIn, reachablePath } from '../helpers/reachable.ts';
import { reactiveProps } from '../helpers/reactive-props.svelte.ts';
import { shown, settledAfter } from '../helpers/wait.ts';
import { createQueryClient } from '#lib/api/query-client.ts';
import CreateTenantDrawer from '#lib/features/operator/tenants/components/CreateTenantDrawer.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
let props: ComponentProps<typeof CreateTenantDrawer>;
const onOpenChange = vi.fn();

beforeEach(() => {
	vi.clearAllMocks();
	h.qc = createQueryClient();
	vi.spyOn(h.qc, 'invalidateQueries').mockResolvedValue(undefined);
	target = document.body.appendChild(document.createElement('div'));
	props = reactiveProps({ open: true, onOpenChange });
	component = mount(CreateTenantDrawer, { target, props });
	flushSync();
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});

const fill = (name: string, value: string) => {
	const el = document.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;
	el.value = value;
	el.dispatchEvent(new Event('input', { bubbles: true }));
	flushSync();
};
const VALUES = {
	slug: 'acme-pharma',
	legal_name: 'Acme Pharma Pvt Ltd',
	display_name: 'Acme Pharma',
	admin_first_name: 'Asha',
	admin_last_name: 'Rao',
	admin_email: 'asha@acme.test',
	admin_password: 'Str0ng-Passw0rd!'
};
const fillAll = () => {
	for (const [k, v] of Object.entries(VALUES)) fill(k, v);
};
const submit = () => {
	document.querySelector<HTMLFormElement>('#register-tenant-form')!.requestSubmit();
	flushSync();
};

describe('CreateTenantDrawer is a FormSheet', () => {
	it('the submit button is in the sheet footer and points at the form', () => {
		const btn = document.querySelector<HTMLButtonElement>('button[type="submit"]')!;
		expect(btn.getAttribute('form')).toBe('register-tenant-form');
		expect(document.querySelector('[data-slot="sheet-footer"]')!.contains(btn)).toBe(true);
		expect(document.querySelector('[data-slot="sheet-content"]')!.className).toContain(
			'material-milk'
		);
	});

	it('a submit calls the mutation with the parsed values, then shows the one-time credentials in the sheet', async () => {
		gw.registerTenant.mockResolvedValue({ tenant_id: 't-1' });
		fillAll();
		submit();
		await vi.waitFor(() => expect(document.body.textContent).toContain('one-time view'));
		expect(gw.registerTenant).toHaveBeenCalledTimes(1);
		expect(gw.registerTenant.mock.calls[0]![0]).toMatchObject(VALUES);
		expect(onOpenChange).not.toHaveBeenCalled(); // the sheet stays open to show the credentials
		expect(document.body.textContent).toContain(VALUES.admin_password);
		// each credential has its own copy button (the shared CopyButton)
		for (const label of ['Copy tenant ID', 'Copy email', 'Copy password'])
			expect(document.querySelector(`button[aria-label="${label}"]`), label).not.toBeNull();
		// the form is not holding the password any more, and there is no footer submit
		expect(document.querySelector('#register-tenant-form')).toBeNull();
		expect(document.querySelector('[data-slot="sheet-footer"]')).toBeNull();
	});

	// re-review 2 RR2-M6: a new owner's initial password lives 24 hours too, said before and after it is shown
	it('says the initial password works for 24 hours, in the form and beside the one-time password', async () => {
		expect(document.body.textContent).toContain('works for 24 hours');
		gw.registerTenant.mockResolvedValue({ tenant_id: 't-1' });
		fillAll();
		submit();
		await vi.waitFor(() => expect(document.body.textContent).toContain('one-time view'));
		expect(document.body.textContent).toContain('works for 24 hours');
	});

	// a login is (company, email) (ADR 0079 amendment, 2026-12-09): the typed password is the new company's login,
	// whoever the owner is elsewhere
	it('the typed password is shown once, whoever the owner is elsewhere', async () => {
		gw.registerTenant.mockResolvedValue({ tenant_id: 't-1' });
		fillAll();
		submit();
		await vi.waitFor(() => expect(document.body.textContent).toContain('one-time view'));
		expect(document.body.textContent).toContain(VALUES.admin_password);
		expect(document.body.textContent).not.toContain('keeps their own sign-in');
	});

	it('says nothing about a sign-in to another company in the form', () => {
		expect(document.body.textContent).not.toContain('another LeadKart company');
	});

	it('after the save settles and the sheet closes, the mutation cache holds nothing equal to the typed password', async () => {
		gw.registerTenant.mockResolvedValue({ tenant_id: 't-1' });
		fillAll();
		submit();
		await vi.waitFor(() => expect(document.body.textContent).toContain('one-time view'));
		[...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Done')!.click();
		flushSync();
		props.open = false;
		flushSync();
		expect(gw.registerTenant.mock.calls[0]![0].admin_password).toBe(VALUES.admin_password);
		const entries = h.qc.getMutationCache().getAll();
		expect(entries.length).toBeGreaterThan(0);
		for (const m of entries) {
			// behaviour, not serialisation: a holder that kept the password in a closure is found by calling it
			expect(
				reachablePath(m, VALUES.admin_password),
				'a path from the cache entry to the password'
			).toBeNull();
			const holders = holdersIn(m.state.variables);
			expect(holders.length).toBe(1);
			expect(() => holders[0]!.take(), 'reading the holder again yields nothing').toThrow();
		}
		expect(document.body.textContent).not.toContain(VALUES.admin_password);
	});

	it('Done closes the sheet; reopening shows an empty form, never the previous credentials', async () => {
		gw.registerTenant.mockResolvedValue({ tenant_id: 't-1' });
		fillAll();
		submit();
		await vi.waitFor(() => expect(document.body.textContent).toContain('one-time view'));
		[...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Done')!.click();
		flushSync();
		expect(onOpenChange).toHaveBeenCalledWith(false);
		props.open = false;
		flushSync();
		props.open = true;
		flushSync();
		await vi.waitFor(() => expect(document.querySelector('#register-tenant-form')).not.toBeNull());
		expect(document.body.textContent).not.toContain(VALUES.admin_password);
		expect(document.querySelector<HTMLInputElement>('input[name="slug"]')!.value).toBe('');
	});

	it('a 422 on a name field renders as that field`s message and focuses it', async () => {
		gw.registerTenant.mockRejectedValue(
			new ValidationError({ display_name: 'invalid_characters' }, 422)
		);
		fillAll();
		submit();
		const field = () => document.querySelector<HTMLInputElement>('input[name="display_name"]')!;
		await vi.waitFor(() => expect(field().getAttribute('aria-invalid')).toBe('true'));
		expect(document.body.textContent).toContain(
			'Remove line breaks, tabs and invisible characters.'
		);
		await vi.waitFor(() => expect(document.activeElement).toBe(field()));
	});
});

describe('a result that arrives after the sheet was closed never reappears (one-time credentials)', () => {
	it('submit, close, the request resolves, reopen: an empty form, no password, no one-time view', async () => {
		let resolveCall!: (v: unknown) => void;
		gw.registerTenant.mockReturnValue(new Promise((r) => (resolveCall = r)));
		fillAll();
		submit();
		props.open = false;
		flushSync();
		// the late answer lands on the closed sheet
		await settledAfter(() => resolveCall({ tenant_id: 't-late' }));
		props.open = true;
		const slug = await shown<HTMLInputElement>('#register-tenant-form input[name="slug"]');
		expect(slug.value).toBe('');
		expect(document.body.textContent).not.toContain('Str0ng-Passw0rd!');
		expect(document.body.textContent).not.toContain('one-time view');
	});

	it('what was typed (a password included) is dropped when the sheet closes', () => {
		fillAll();
		props.open = false;
		flushSync();
		props.open = true;
		flushSync();
		expect(document.querySelector<HTMLInputElement>('input[name="admin_password"]')!.value).toBe(
			''
		);
	});

	it('the credentials view is cleared when the sheet is closed and opened again', async () => {
		gw.registerTenant.mockResolvedValue({ tenant_id: 't-1' });
		fillAll();
		submit();
		await vi.waitFor(() => expect(document.body.textContent).toContain('one-time view'));
		props.open = false;
		flushSync();
		props.open = true;
		flushSync();
		expect(document.body.textContent).not.toContain('one-time view');
		expect(document.querySelector('#register-tenant-form')).not.toBeNull();
	});
});
