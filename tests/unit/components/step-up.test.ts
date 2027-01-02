/**
 * "Confirm it's you": the second-factor code is asked in the dialog that was refused (entering a company,
 * impersonating) or on its own (the company banner, when Go's step-up window lapses mid-page), and what was
 * typed before is kept.
 */
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { QueryClient } from '@tanstack/svelte-query';

const h = vi.hoisted(() => ({ qc: undefined as unknown as QueryClient }));
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc,
		{},
		{ swallowRejections: true }
	)
);
const nav = vi.hoisted(() => ({
	beforeNavigate: vi.fn(),
	goto: vi.fn(() => Promise.resolve()),
	invalidate: vi.fn(() => Promise.resolve())
}));
vi.mock('$app/navigation', () => nav);
vi.mock('$app/paths', () => ({ resolve: (p: string) => `/${p}` }));
vi.mock('$app/state', () => ({
	page: {
		data: { tenantContext: { displayName: 'Acme', isPlatform: false } },
		url: new URL('http://localhost/operator/scope/profile')
	}
}));
const auth = vi.hoisted(() => ({ stepUp: vi.fn() }));
vi.mock('#lib/features/auth/api.ts', () => auth);
vi.mock('#lib/features/auth/api', () => auth);
const capabilities = vi.hoisted(() => ({ refreshCapabilities: vi.fn(() => Promise.resolve()) }));
vi.mock('#lib/api/capabilities-refresh.ts', () => capabilities);
const scope = vi.hoisted(() => ({ enterScope: vi.fn(), exitScope: vi.fn() }));
vi.mock('#lib/features/operator/scope/api.ts', () => scope);
vi.mock('#lib/features/operator/scope/api', () => scope);
const impersonation = vi.hoisted(() => ({ start: vi.fn() }));
vi.mock('#lib/features/operator/impersonation/queries.ts', async (importOriginal) => {
	const { createMutation } = await import('@tanstack/svelte-query');
	return {
		...(await importOriginal<object>()),
		startImpersonationMutation: () => createMutation(() => ({ mutationFn: impersonation.start }))
	};
});

import { StepUpRequiredError } from '#lib/api/api-errors.ts';
import { createQueryClient, stepUpSignalOf } from '#lib/api/query-client.ts';
import type { EnterScope } from '#lib/features/operator/scope/enter-scope.svelte.ts';
import TenantContextBanner from '#lib/layouts/TenantContextBanner.svelte';
import ImpersonateModal from '#lib/features/operator/impersonation/components/ImpersonateModal.svelte';
import { createStepUp } from '#lib/features/auth/step-up.svelte.ts';
import EnterScopeHost from '../stubs/EnterScopeHost.svelte';
import en from '../../../src/lib/i18n/locales/en.json';
import { fakeTenant } from '../../support/fake/vitest.ts';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;

beforeEach(() => {
	vi.clearAllMocks();
	auth.stepUp.mockResolvedValue(undefined);
	h.qc = createQueryClient();
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});

const field = <T extends HTMLElement = HTMLInputElement>(selector: string) =>
	document.querySelector<T>(selector);
const fill = (selector: string, value: string, event = 'input') => {
	const el = field(selector)!;
	el.value = value;
	el.dispatchEvent(new Event(event, { bubbles: true }));
	flushSync();
};
const submit = (formId: string) => {
	field<HTMLFormElement>(`#${formId}`)!.requestSubmit();
	flushSync();
};
const codeField = () => field('input[name="step_up_code"]');

describe('createStepUp', () => {
	it('submit confirms the code, then reads capabilities and every query again', async () => {
		const invalidate = vi.spyOn(h.qc, 'invalidateQueries');
		const stepUp = createStepUp();
		await stepUp.submit('123 456');
		expect(auth.stepUp).toHaveBeenCalledWith('123456');
		expect(capabilities.refreshCapabilities).toHaveBeenCalledTimes(1);
		expect(invalidate).toHaveBeenCalled();
		expect(stepUp.needed).toBe(false);
	});
});

describe('TenantContextBanner', () => {
	it('opens "Confirm it\'s you" when a read of the page was refused for step-up', async () => {
		component = mount(TenantContextBanner, { target });
		flushSync();
		expect(codeField()).toBeNull();
		stepUpSignalOf(h.qc).raise();
		flushSync();
		await vi.waitFor(() => expect(codeField()).not.toBeNull());
		expect(document.body.textContent).toContain(en.auth.stepUp.title);
		fill('input[name="step_up_code"]', '123456');
		submit('step-up-form');
		await vi.waitFor(() => expect(auth.stepUp).toHaveBeenCalledWith('123456'));
		await vi.waitFor(() => expect(stepUpSignalOf(h.qc).needed).toBe(false));
	});
});

describe('EnterScopeDialog', () => {
	it('keeps the reason when the code is asked, and sends both', async () => {
		scope.enterScope
			.mockRejectedValueOnce(new StepUpRequiredError())
			.mockResolvedValueOnce('fp-acme');
		let entry!: EnterScope;
		component = mount(EnterScopeHost, {
			target,
			props: { onEntry: (e: EnterScope) => (entry = e) }
		});
		flushSync();
		entry.start({ slug: 'acme', display_name: 'Acme Pharma' });
		flushSync();
		fill('select[name="purpose"]', 'support', 'change');
		fill('input[name="note"]', 'ticket 4412');
		submit('enter-scope-form');
		await vi.waitFor(() => expect(codeField()).not.toBeNull());
		expect(field('input[name="note"]')!.value).toBe('ticket 4412');
		expect(document.querySelectorAll('[data-testid="step-up"]')).toHaveLength(1);
		fill('input[name="step_up_code"]', '123456');
		submit('enter-scope-form');
		await vi.waitFor(() =>
			expect(scope.enterScope).toHaveBeenLastCalledWith({
				slug: 'acme',
				reason: 'Customer support request: ticket 4412',
				code: '123456'
			})
		);
		await vi.waitFor(() => expect(nav.goto).toHaveBeenCalledWith('/operator/scope/profile'));
	});
});

describe('ImpersonateModal', () => {
	it('retries the start after the code', async () => {
		impersonation.start
			.mockRejectedValueOnce(new StepUpRequiredError())
			.mockResolvedValueOnce(undefined);
		component = mount(ImpersonateModal, {
			target,
			props: {
				open: true,
				tenant: fakeTenant({ id: 't-1', display_name: 'Acme' }, { lenient: true }),
				onOpenChange: () => {}
			}
		});
		flushSync();
		fill('[name="reason"]', 'customer asked for help');
		submit('impersonate-form');
		await vi.waitFor(() => expect(codeField()).not.toBeNull());
		expect(auth.stepUp).not.toHaveBeenCalled();
		fill('input[name="step_up_code"]', '123456');
		submit('impersonate-form');
		await vi.waitFor(() => expect(impersonation.start).toHaveBeenCalledTimes(2));
		expect(auth.stepUp).toHaveBeenCalledWith('123456');
		expect(impersonation.start.mock.calls[1]![0]).toEqual({
			target_tenant_id: 't-1',
			reason: 'customer asked for help',
			duration_minutes: 30
		});
	});
});
