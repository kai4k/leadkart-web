/**
 * The company picker (ADR 0079): one full-width button per company, each a submit of the one form (`membership_id`),
 * so it works without JavaScript; the company the session is already in is off and says so; the refusal is the form's
 * line; the way out is a link (another account on sign-in, back to Home when switching). A choice that ends in a
 * redirect changes the session, so the other tabs are told, as after a sign-in.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, tick, unmount } from 'svelte';

type Submit = (input: {
	formElement: HTMLFormElement;
	cancel: () => void;
}) => (opts: {
	result: { type: string; data?: unknown };
	update: () => Promise<void>;
}) => Promise<void>;
const captured = vi.hoisted(() => ({ submit: undefined as unknown }));
vi.mock('$app/forms', () => ({
	enhance: (_n: unknown, submit: unknown) => {
		captured.submit = submit;
		return { destroy() {} };
	},
	applyAction: async () => {},
	deserialize: () => ({})
}));
vi.mock('$app/state', () => ({ page: { url: new URL('http://x/choose-company'), data: {} } }));
// route ids to paths: the groups are not in the URL
vi.mock('$app/paths', () => ({ resolve: (p: string) => p.replace(/\/\([^)]+\)/g, '') }));
const announce = vi.hoisted(() => vi.fn());
vi.mock('#lib/api/operator-scope.ts', () => ({ announceContextChange: announce }));

import CompanyPicker from '#lib/features/auth/components/CompanyPicker.svelte';

const A = '00000000-0000-4000-8000-00000000000a';
const B = '00000000-0000-4000-8000-00000000000b';
const COMPANIES = [
	{ membership_id: A, company_name: 'Acme Pharma' },
	{ membership_id: B, company_name: 'Beta Labs' }
];

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
function render(props: Record<string, unknown>) {
	target = document.body.appendChild(document.createElement('div'));
	component = mount(CompanyPicker, {
		target,
		props: { companies: COMPANIES, current: null, mode: 'signin', form: null, ...props } as never
	});
	flushSync();
}
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
	vi.clearAllMocks();
});

const choices = () => [...target.querySelectorAll<HTMLButtonElement>('button[type="submit"]')];
const text = () => target.textContent?.replace(/\s+/g, ' ') ?? '';

describe('CompanyPicker', () => {
	it('sign-in: one submit per company, named membership_id, and a way to another account', () => {
		render({});
		expect(target.querySelector('h1')?.textContent?.trim()).toBe('Choose a company');
		expect(text()).toContain(
			'You work with more than one company on LeadKart. Choose the one to open.'
		);
		expect(choices().map((b) => [b.name, b.value, b.textContent?.trim(), b.disabled])).toEqual([
			['membership_id', A, 'Acme Pharma', false],
			['membership_id', B, 'Beta Labs', false]
		]);
		const form = target.querySelector('form')!;
		expect(form.method).toBe('post');
		const out = target.querySelector<HTMLAnchorElement>('a[href="/signin"]');
		expect(out?.textContent?.trim()).toBe('Use a different account');
	});

	it('switch: the current company is off and says so; Back goes home', () => {
		render({ mode: 'switch', current: A });
		expect(text()).toContain('Open another company. You stay signed in.');
		const [acme, beta] = choices();
		expect(acme.disabled).toBe(true);
		expect(acme.textContent).toContain('Current');
		expect(beta.disabled).toBe(false);
		expect(target.querySelector<HTMLAnchorElement>('a[href="/home"]')?.textContent?.trim()).toBe(
			'Back'
		);
		expect(target.querySelector('a[href="/signin"]')).toBeNull();
	});

	it('a refusal is the form’s line', () => {
		render({
			form: {
				values: {},
				fieldKeys: {},
				fieldMessages: {},
				formErrorKey: 'auth.errors.companyNotAvailable'
			}
		});
		expect(target.querySelector('[role="alert"]')?.textContent).toContain(
			'That company is no longer available. Choose another.'
		);
	});

	it('a choice that redirects tells the other tabs; a refused one does not', async () => {
		render({});
		const form = target.querySelector('form')!;
		const after = (captured.submit as Submit)({ formElement: form, cancel: vi.fn() });
		await after({ result: { type: 'redirect' }, update: () => Promise.resolve() });
		await tick();
		expect(announce).toHaveBeenCalledExactlyOnceWith('session');
		const again = (captured.submit as Submit)({ formElement: form, cancel: vi.fn() });
		await again({ result: { type: 'failure', data: {} }, update: () => Promise.resolve() });
		await tick();
		expect(announce).toHaveBeenCalledTimes(1);
	});

	it('none of the companies can be opened now: says so, nothing to press', () => {
		render({ companies: [] });
		expect(choices()).toHaveLength(0);
		expect(text()).toContain('None of your companies can be opened right now.');
	});
});
