/** The palette's records: asked once typing pauses, grouped by kind, each hit a link to its record. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, unmount } from 'svelte';
import { shown, until } from '../helpers/wait.ts';
import { RecordSearchResponse } from '#lib/api/generated/openapi-zod.ts';
import { fake } from '../../support/fake/vitest.ts';

const who = vi.hoisted(() => ({ platform: false }));
const asked = vi.hoisted(() => ({
	text: undefined as undefined | (() => string | undefined),
	tenants: [] as object[]
}));
// the client project's `resolve` answers the route id; this fills it in as SvelteKit does
vi.mock('$app/paths', () => ({
	resolve: (route: string, params: Record<string, string> = {}) =>
		route.replace('/(app)', '').replace(/\[+(\w+)[^\]]*\]+/g, (_, key: string) => params[key] ?? '')
}));
vi.mock('$app/navigation', () => ({
	beforeNavigate: () => {},
	goto: vi.fn(),
	invalidate: vi.fn()
}));
vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: {
		principal: { email: 'asha@acme.test' },
		get capabilities() {
			return { is_platform: who.platform };
		},
		inTenantContext: false,
		canAny: () => true,
		can: () => true,
		logout: vi.fn()
	},
	...(await import('../stubs/step-up-stub.ts'))
}));
vi.mock('#lib/features/search/queries.ts', () => ({
	omniSearchQuery: () => ({
		data: { persons: [], tenants: asked.tenants, tenants_has_more: asked.tenants.length > 0 },
		isPending: false
	}),
	recordSearchQuery: (getText: () => string | undefined) => {
		asked.text = getText;
		const hit = (n: number, title: string) => ({
			id: `019f3000-0000-7000-8000-00000000000${n}`,
			title,
			subtitle: ''
		});
		return {
			data: fake(RecordSearchResponse, {
				groups: [
					{ kind: 'leads', hits: [hit(1, 'Ravi')] },
					{ kind: 'customers', hits: [hit(2, 'Ravi Medicals')] },
					{ kind: 'a-kind-from-the-future', hits: [hit(3, 'Nowhere')] }
				],
				has_partial: true
			}),
			isPending: false,
			isError: false
		};
	}
}));
vi.mock('#lib/features/operator/index.ts', async () => ({
	EnterScopeDialog: (await import('../stubs/EnterScopeDialogStub.svelte')).default,
	createEnterScope: (await import('#lib/features/operator/scope/enter-scope.svelte.ts'))
		.createEnterScope,
	PERSON_PANE: 'person'
}));
vi.mock('#lib/features/operator/scope/queries.ts', () => import('../stubs/scope-queries-stub.ts'));
vi.mock('$app/state', () => ({ page: { data: {}, url: new URL('http://x/') } }));
vi.mock('#lib/config/nav.ts', () => ({ visibleNav: () => [] }));

import CommandPalette from '#lib/features/search/components/CommandPalette.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	Element.prototype.scrollIntoView = vi.fn();
	who.platform = false;
	asked.text = undefined;
	asked.tenants = [];
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});

async function type(text: string) {
	component = mount(CommandPalette, { target, props: { open: true, onOpenChange: vi.fn() } });
	const input = await shown<HTMLInputElement>('input[aria-label="Search"]');
	input.value = text;
	input.dispatchEvent(new Event('input', { bubbles: true }));
}
const text = () => document.body.textContent ?? '';
const link = (title: string) =>
	[...document.querySelectorAll('a')].find((a) => a.textContent?.includes(title));

describe('the command palette record search', () => {
	it('record search opens a customer through its lead', async () => {
		await type('ravi');
		await until(() =>
			expect(link('Ravi Medicals')?.getAttribute('href')).toBe(
				'/leads/all/019f3000-0000-7000-8000-000000000002'
			)
		);
		expect(text()).toContain('Customers');
		expect(text()).not.toContain('by phone');
		expect(text()).not.toContain('Nowhere');
		expect(text()).toContain('Some results may be missing.');
	});

	it('digits label the phone match', async () => {
		await type('98765');
		await until(() => expect(text()).toContain('Customers by phone'));
		expect(text()).toContain('Leads by phone');
		expect(asked.text?.()).toBe('98765');
	});

	it('operator palette keeps its tenant search', async () => {
		who.platform = true;
		await type('ravi');
		await until(() => expect(text()).toContain('No matches.'));
		expect(asked.text).toBeUndefined();
	});

	it('says more matched than the directory search lists', async () => {
		who.platform = true;
		asked.tenants = [
			{ id: 't1', display_name: 'Ravi Pharma', slug: 'ravi', legal_name: 'Ravi Pharma' }
		];
		await type('ravi');
		await until(() => expect(text()).toContain('type more to narrow'));
	});
});
