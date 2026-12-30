/**
 * ADR 0076 P3: a LeadKart operator gives a reason before entering a company. The dialog asks for a purpose
 * from a short list plus optional details, sends `{ slug, reason }` to the BFF (which signs the reason into
 * the scope cookie: it never appears in the URL), and shows a refused reason (400
 * `tenant_scope_reason_required`) inside the dialog, which stays open.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import type { QueryClient } from '@tanstack/svelte-query';

const h = vi.hoisted(() => ({ qc: undefined as unknown as QueryClient }));
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc
	)
);
const nav = vi.hoisted(() => ({
	beforeNavigate: vi.fn(),
	goto: vi.fn(() => Promise.resolve()),
	invalidate: vi.fn(() => Promise.resolve())
}));
vi.mock('$app/navigation', () => nav);
vi.mock('$app/paths', () => ({ resolve: (p: string) => `/${p}` }));
// the dialog reads the operator's own company from the session (page data): none here, so it always asks
vi.mock('$app/state', () => ({ page: { data: {} } }));
const gw = vi.hoisted(() => ({ enterScope: vi.fn(), exitScope: vi.fn() }));
vi.mock('#lib/features/operator/scope/api.ts', () => gw);
vi.mock('#lib/features/operator/scope/api', () => gw);

import { ApiError } from '#lib/api/api-errors.ts';
import { createQueryClient } from '#lib/api/query-client.ts';
import type { EnterScope } from '#lib/features/operator/scope/enter-scope.svelte.ts';
import EnterScopeHost from '../stubs/EnterScopeHost.svelte';

const ACME = { slug: 'acme', display_name: 'Acme Pharma' };

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
let entry: EnterScope;

beforeEach(() => {
	vi.clearAllMocks();
	h.qc = createQueryClient();
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});

/** The surface's entry, started for Acme: the reason dialog opens (Acme is not the operator's own company). */
function open() {
	component = mount(EnterScopeHost, { target, props: { onEntry: (e: EnterScope) => (entry = e) } });
	flushSync();
	entry.start(ACME);
	flushSync();
}
const dialogOpen = () => document.querySelector('#enter-scope-form') !== null;
const purpose = () => document.querySelector<HTMLSelectElement>('select[name="purpose"]')!;
const note = () => document.querySelector<HTMLInputElement>('input[name="note"]')!;
const pick = (value: string) => {
	purpose().value = value;
	purpose().dispatchEvent(new Event('change', { bubbles: true }));
	flushSync();
};
const type = (value: string) => {
	note().value = value;
	note().dispatchEvent(new Event('input', { bubbles: true }));
	flushSync();
};
const submit = () => {
	document.querySelector<HTMLFormElement>('#enter-scope-form')!.requestSubmit();
	flushSync();
};

describe('EnterScopeDialog', () => {
	it('names the company and asks for a purpose and optional details', () => {
		open();
		expect(document.body.textContent).toContain('Enter Acme Pharma');
		expect(purpose().value).toBe('');
		const labels = [...purpose().options].map((o) => o.textContent?.trim());
		expect(labels).toContain('Customer support request');
		expect(labels).toContain('Other');
		expect(note()).not.toBeNull();
		expect(note().required).toBe(false);
	});

	it('sends the slug and the composed reason, then the tenant context is entered', async () => {
		gw.enterScope.mockResolvedValue('fp-acme');
		open();
		pick('support');
		type('ticket 4412');
		submit();
		await vi.waitFor(() => expect(gw.enterScope).toHaveBeenCalledTimes(1));
		expect(gw.enterScope).toHaveBeenCalledWith({
			slug: 'acme',
			reason: 'Customer support request: ticket 4412'
		});
		await vi.waitFor(() => expect(nav.goto).toHaveBeenCalledWith('/operator/scope/profile'));
		// the reason (and the company) never reach the URL
		for (const [url] of nav.goto.mock.calls as unknown as [string][]) {
			expect(url).not.toContain('4412');
			expect(url).not.toContain('acme');
		}
		await vi.waitFor(() => expect(dialogOpen()).toBe(false));
	});

	it('nothing is sent without a purpose', () => {
		open();
		type('ticket 4412');
		submit();
		expect(gw.enterScope).not.toHaveBeenCalled();
	});

	it('"Other" needs details before anything is sent', () => {
		open();
		pick('other');
		submit();
		expect(gw.enterScope).not.toHaveBeenCalled();
		expect(note().getAttribute('aria-invalid')).toBe('true');
		expect(document.body.textContent).toContain('Describe the reason');
	});

	it('details the BFF would refuse are refused here first', () => {
		open();
		pick('support');
		type('Prüfung');
		submit();
		expect(gw.enterScope).not.toHaveBeenCalled();
		expect(note().getAttribute('aria-invalid')).toBe('true');
	});

	it('a refused reason (400 tenant_scope_reason_required) is said inside the dialog, which stays open', async () => {
		gw.enterScope.mockRejectedValue(
			ApiError.fromResponse(new Response(null, { status: 400 }), {
				error: 'tenant_scope_reason_required',
				errors: { reason: ['too_long'] }
			})
		);
		open();
		pick('data');
		submit();
		await vi.waitFor(() =>
			expect(document.querySelector('[role="alert"]')?.textContent).toContain(
				'Give a reason for entering this company'
			)
		);
		expect(nav.goto).not.toHaveBeenCalled();
		expect(dialogOpen()).toBe(true);
	});

	it('announces "Opening <company>…" in a live region while the entry is in flight, and clears it after', async () => {
		let finish: (fp: string) => void = () => {};
		gw.enterScope.mockReturnValue(
			new Promise<string>((resolve) => {
				finish = resolve;
			})
		);
		open();
		const status = () =>
			document.querySelector('[data-testid="enter-scope-status"]') as HTMLElement | null;
		// present BEFORE the change, so assistive technology announces the text when it appears
		expect(status()?.getAttribute('role')).toBe('status');
		expect(status()?.textContent?.trim()).toBe('');
		pick('support');
		submit();
		await vi.waitFor(() => expect(status()?.textContent).toContain('Opening Acme Pharma…'));
		finish('fp-acme');
		await vi.waitFor(() => expect(status()?.textContent?.trim() ?? '').toBe(''));
	});

	it('the region in the dialog speaks for it while it is open; the one outside stays quiet (no double announcement)', async () => {
		gw.enterScope.mockReturnValue(new Promise<string>(() => {}));
		open();
		pick('support');
		submit();
		await vi.waitFor(() => expect(entry.entering).toStrictEqual(ACME));
		flushSync();
		expect(document.querySelector('[data-testid="enter-scope-status"]')?.textContent?.trim()).toBe(
			'Opening Acme Pharma…'
		);
		expect(
			document.querySelector('[data-testid="enter-scope-status-direct"]')?.textContent?.trim()
		).toBe('');
	});

	it('a submit with no company open sends nothing', async () => {
		component = mount(EnterScopeHost, {
			target,
			props: { onEntry: (e: EnterScope) => (entry = e) }
		});
		flushSync();
		await entry.submit('Customer support request');
		expect(gw.enterScope).not.toHaveBeenCalled();
	});
});
