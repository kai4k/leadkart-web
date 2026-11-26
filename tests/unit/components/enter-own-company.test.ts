/**
 * ADR 0076 P3, matched to Go: LeadKart staff are asked for a reason only for a company that is NOT their own.
 * Entering the operator's own platform company opens no dialog and asks nothing: it enters at once.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount, type ComponentProps } from 'svelte';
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
import { reactiveProps } from '../helpers/reactive-props.svelte.ts';
import * as viewModels from '#lib/features/operator/scope/view-models.ts';
import EnterScopeDialog from '#lib/features/operator/scope/components/EnterScopeDialog.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
const onOpenChange = vi.fn();

beforeEach(() => {
	vi.clearAllMocks();
	h.qc = createQueryClient();
	h.ownSlug = 'leadkart';
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});

function open(slug: string) {
	const props = reactiveProps<ComponentProps<typeof EnterScopeDialog>>({
		open: true,
		onOpenChange,
		tenant: { slug, display_name: 'Somewhere' }
	});
	component = mount(EnterScopeDialog, { target, props });
	flushSync();
}

describe('entering the operator’s own company', () => {
	it('asks nothing: no dialog, it enters at once with the slug alone (no reason: the BFF decides own itself)', async () => {
		gw.enterScope.mockResolvedValue('fp-own');
		open('leadkart');
		expect(document.querySelector('#enter-scope-form')).toBeNull();
		await vi.waitFor(() => expect(gw.enterScope).toHaveBeenCalledTimes(1));
		const [req] = gw.enterScope.mock.calls[0] as [Record<string, unknown>];
		expect(req).toStrictEqual({ slug: 'leadkart' });
		await vi.waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
	});

	it('the placeholder reason is gone: nothing invents a reason for the own company', () => {
		expect('OWN_COMPANY_REASON' in viewModels).toBe(false);
	});

	it('another company still asks for a reason', () => {
		open('acme');
		expect(document.querySelector('#enter-scope-form')).not.toBeNull();
		expect(gw.enterScope).not.toHaveBeenCalled();
	});

	it('with no known own company it asks (never enters on a guess)', () => {
		h.ownSlug = undefined;
		open('leadkart');
		expect(document.querySelector('#enter-scope-form')).not.toBeNull();
		expect(gw.enterScope).not.toHaveBeenCalled();
	});
});
