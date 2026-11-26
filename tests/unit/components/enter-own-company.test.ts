/**
 * The ONE entry into a company (`createEnterScope().start(target)`, review G4 I-6): a user action starts the write,
 * never an effect. ADR 0076 P3, matched to Go: LeadKart staff are asked for a reason only for a company that is NOT
 * their own, so their own company enters at once, with the slug alone. Either way the entry is busy while it runs
 * (a second start does nothing), a live region that is always in the page says "Opening <company>…", and unsaved
 * input on the page is asked about first.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import type { QueryClient } from '@tanstack/svelte-query';

const h = vi.hoisted(() => ({
	qc: undefined as unknown as QueryClient,
	ownSlug: 'leadkart' as string | undefined
}));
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
vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: {
		get capabilities() {
			return h.ownSlug === undefined ? undefined : { tenant_slug: h.ownSlug };
		}
	}
}));
const gw = vi.hoisted(() => ({ enterScope: vi.fn(), exitScope: vi.fn() }));
vi.mock('#lib/features/operator/scope/api.ts', () => gw);
vi.mock('#lib/features/operator/scope/api', () => gw);

import { createQueryClient } from '#lib/api/query-client.ts';
import { toast } from '#lib/components/ui/index.ts';
import { guardInRoot } from '../helpers/guard-root.svelte.ts';
import * as viewModels from '#lib/features/operator/scope/view-models.ts';
import type { EnterScope } from '#lib/features/operator/scope/enter-scope.svelte.ts';
import EnterScopeHost from '../stubs/EnterScopeHost.svelte';

const OWN = { slug: 'leadkart', display_name: 'LeadKart HQ' };

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
let disposeGuard: (() => void) | undefined;

beforeEach(() => {
	vi.clearAllMocks();
	h.qc = createQueryClient();
	h.ownSlug = 'leadkart';
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	disposeGuard?.();
	disposeGuard = undefined;
	target.remove();
	document.body.innerHTML = '';
	vi.restoreAllMocks();
});

function mountEntry(): EnterScope {
	let entry: EnterScope | undefined;
	component = mount(EnterScopeHost, { target, props: { onEntry: (e: EnterScope) => (entry = e) } });
	flushSync();
	return entry!;
}
const form = () => document.querySelector('#enter-scope-form');
const directStatus = () =>
	document.querySelector<HTMLElement>('[data-testid="enter-scope-status-direct"]');
/** An entry whose BFF answer the test releases. */
function holdEntry(): (fingerprint: string) => void {
	let finish: (fp: string) => void = () => {};
	gw.enterScope.mockReturnValue(
		new Promise<string>((resolve) => {
			finish = resolve;
		})
	);
	return (fp) => finish(fp);
}

describe('entering the operator’s own company', () => {
	it('mounting the entry starts nothing: only start() writes', () => {
		mountEntry();
		expect(gw.enterScope).not.toHaveBeenCalled();
		expect(form()).toBeNull();
	});

	it('asks nothing: no dialog, it enters at once with the slug alone (no reason: the BFF decides own itself)', async () => {
		gw.enterScope.mockResolvedValue('fp-own');
		const entry = mountEntry();
		expect(entry.start(OWN)).toBe(true);
		flushSync();
		expect(form()).toBeNull();
		await vi.waitFor(() => expect(gw.enterScope).toHaveBeenCalledTimes(1));
		expect(gw.enterScope.mock.calls[0]).toStrictEqual([{ slug: 'leadkart' }]);
		await vi.waitFor(() => expect(nav.goto).toHaveBeenCalledWith('/operator/scope/profile'));
	});

	it('is busy while it runs: a second start sends nothing, and the entry is free again after', async () => {
		const finish = holdEntry();
		const entry = mountEntry();
		entry.start(OWN);
		expect(entry.entering).toStrictEqual(OWN);
		expect(entry.start(OWN)).toBe(false);
		expect(entry.start({ slug: 'acme', display_name: 'Acme Pharma' })).toBe(false);
		flushSync();
		expect(form(), 'no reason dialog over a running entry').toBeNull();
		finish('fp-own');
		await vi.waitFor(() => expect(entry.entering).toBeNull());
		expect(gw.enterScope).toHaveBeenCalledTimes(1);
	});

	it('a live region, in the page before anything runs, says "Opening <company>…" while it runs', async () => {
		const finish = holdEntry();
		const entry = mountEntry();
		expect(directStatus()?.getAttribute('role')).toBe('status');
		expect(directStatus()?.textContent?.trim()).toBe('');
		entry.start(OWN);
		flushSync();
		expect(directStatus()?.textContent).toContain('Opening LeadKart HQ…');
		finish('fp-own');
		await vi.waitFor(() => expect(directStatus()?.textContent?.trim()).toBe(''));
	});

	it('a failure is said (nothing renders it inline) and the entry can be tried again', async () => {
		const said = vi.spyOn(toast, 'error');
		gw.enterScope.mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce('fp-own');
		const entry = mountEntry();
		entry.start(OWN);
		await vi.waitFor(() => expect(said).toHaveBeenCalledTimes(1));
		expect(entry.entering).toBeNull();
		expect(entry.start(OWN)).toBe(true);
		await vi.waitFor(() => expect(gw.enterScope).toHaveBeenCalledTimes(2));
	});

	it('lands where the caller asked (the lifecycle actions open the company on its settings)', async () => {
		gw.enterScope.mockResolvedValue('fp-own');
		const entry = mountEntry();
		entry.start(OWN, 'operator/scope/settings');
		await vi.waitFor(() => expect(nav.goto).toHaveBeenCalledWith('/operator/scope/settings'));
	});

	it('unsaved input on the page is asked about first: declined, nothing starts', () => {
		disposeGuard = guardInRoot(() => true);
		const ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
		const entry = mountEntry();
		expect(entry.start(OWN)).toBe(false);
		expect(ask).toHaveBeenCalledTimes(1);
		expect(entry.entering).toBeNull();
		expect(gw.enterScope).not.toHaveBeenCalled();
	});

	it('the placeholder reason is gone: nothing invents a reason for the own company', () => {
		expect('OWN_COMPANY_REASON' in viewModels).toBe(false);
	});
});

describe('entering another company', () => {
	it('opens the reason dialog and sends nothing until a reason is given', () => {
		const entry = mountEntry();
		expect(entry.start({ slug: 'acme', display_name: 'Acme Pharma' })).toBe(true);
		flushSync();
		expect(form()).not.toBeNull();
		expect(gw.enterScope).not.toHaveBeenCalled();
	});

	it('with no known own company it asks (never enters on a guess)', () => {
		h.ownSlug = undefined;
		const entry = mountEntry();
		entry.start(OWN);
		flushSync();
		expect(form()).not.toBeNull();
		expect(gw.enterScope).not.toHaveBeenCalled();
	});

	it('the reason dialog submits once: a second submit while it runs sends nothing, then it lands as asked', async () => {
		const finish = holdEntry();
		const entry = mountEntry();
		entry.start({ slug: 'acme', display_name: 'Acme Pharma' }, 'operator/scope/settings');
		flushSync();
		const first = entry.submit('Customer support request');
		await entry.submit('Customer support request');
		finish('fp-acme');
		await first;
		expect(gw.enterScope).toHaveBeenCalledTimes(1);
		expect(gw.enterScope).toHaveBeenCalledWith({
			slug: 'acme',
			reason: 'Customer support request'
		});
		expect(nav.goto).toHaveBeenCalledWith('/operator/scope/settings');
	});
});
