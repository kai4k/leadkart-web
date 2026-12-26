/**
 * Distribution rules (2.11): the ordered set is saved whole; a member who has left is not offered; a holder of
 * `crm.leads.assign` without the manage permission reads the rules and cannot change them.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { addMessages, init } from 'svelte-i18n';
import en from '#lib/i18n/locales/en.json';
import { DistributionRuleDto } from '#lib/api/generated/openapi-zod.ts';
import { fake } from '../../../support/fake/vitest.ts';

const state = vi.hoisted(() => ({
	held: new Set<string>(),
	rules: undefined as unknown,
	saved: [] as unknown[],
	pickers: [] as unknown[][]
}));
vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: {
		can: (x: string) => state.held.has(x),
		canAny: (...p: string[]) => p.some((x) => state.held.has(x))
	}
}));
vi.mock('#lib/features/leads/distribution/queries.ts', () => ({
	distributionQuery: () => ({
		data: state.rules,
		isPending: false,
		isError: false,
		isSuccess: true,
		isFetching: false,
		error: null,
		refetch: () => {}
	})
}));
vi.mock('#lib/features/leads/distribution/mutations.ts', () => ({
	setDistributionRulesMutation: () => ({
		isPending: false,
		mutateAsync: (body: unknown) => {
			state.saved.push(body);
			return Promise.resolve(null);
		},
		reset: () => {}
	})
}));
vi.mock('#lib/features/users/index.ts', () => ({
	attributionName: (names: Map<string, string>, id: string) => names.get(id) ?? 'Team member',
	memberNamesQuery: () => ({
		data: new Map([
			['m-asha', 'Asha'],
			['m-ravi', 'Ravi']
		])
	}),
	createMemberPicker: (...args: unknown[]) => {
		state.pickers.push(args);
		return { options: [], loading: false, failed: false, emptyState: '', setQuery: () => {} };
	}
}));

import DistributionRules from '#lib/features/leads/distribution/components/DistributionRules.svelte';
import {
	distributionRulesSchema,
	rulesFormSchema
} from '#lib/features/leads/distribution/schemas.ts';
import { P } from '#lib/features/auth/permissions.ts';

addMessages('en', en);
void init({ fallbackLocale: 'en', initialLocale: 'en' });

let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	state.held = new Set([P.crmLeadsAssign, P.crmDistributionRulesManage]);
	state.saved = [];
	state.pickers = [];
	state.rules = distributionRulesSchema.parse({
		rules: [
			{
				kind: 'territory',
				pincode_prefixes: ['4110'],
				districts: [],
				states: [],
				members: ['m-asha']
			},
			{ kind: 'round_robin', pincode_prefixes: [], districts: [], states: [], members: ['m-ravi'] }
		],
		cap_open_leads: 30,
		fallback_membership_id: null,
		first_call_hours: 4,
		updated_at: null,
		updated_by_membership_id: null,
		version: 1
	});
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
});

function render() {
	const target = document.body.appendChild(document.createElement('div'));
	component = mount(DistributionRules, { target });
	flushSync();
	return target;
}
const button = (name: string) =>
	[...document.querySelectorAll('button')].find(
		(b) => (b.getAttribute('aria-label') ?? b.textContent ?? '').trim() === name
	);

describe('a rule', () => {
	it('takes at most 50 people, as Go does', () => {
		const rule = (n: number) => ({
			rules: [
				{
					...fake(DistributionRuleDto, {
						kind: 'round_robin',
						pincode_prefixes: [],
						districts: [],
						states: [],
						members: Array.from(
							{ length: n },
							(_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`
						)
					}),
					key: 1
				}
			],
			cap_open_leads: null,
			fallback_membership_id: '',
			first_call_hours: null,
			reason: 'Cover the new area'
		});
		expect(rulesFormSchema.safeParse(rule(50)).success).toBe(true);
		expect(rulesFormSchema.safeParse(rule(51)).error?.issues).toMatchObject([
			{ path: ['rules[0].members'], message: 'form.errors.tooMany' }
		]);
	});
});

describe('distribution rules', () => {
	it('rules save in order', async () => {
		const page = render();
		button('Move rule 2 up')!.click();
		flushSync();
		const reason = page.querySelector<HTMLTextAreaElement>('textarea[name="reason"]')!;
		reason.value = ' Cover Pune first ';
		reason.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
		button('Save rules')!.click();
		await vi.waitFor(() => expect(state.saved).toHaveLength(1));
		expect((state.saved[0] as { body: unknown }).body).toEqual({
			rules: [
				{
					kind: 'round_robin',
					pincode_prefixes: [],
					districts: [],
					states: [],
					members: ['m-ravi']
				},
				{
					kind: 'territory',
					pincode_prefixes: ['4110'],
					districts: [],
					states: [],
					members: ['m-asha']
				}
			],
			cap_open_leads: 30,
			fallback_membership_id: null,
			first_call_hours: 4,
			reason: 'Cover Pune first'
		});
	});

	it('a left member cannot be picked', () => {
		render();
		// one search per rule and one for the fallback, each offering members still with the company
		expect(state.pickers).toHaveLength(3);
		for (const args of state.pickers) expect(args).toEqual(['lead', { activeOnly: true }]);
	});

	it('read-only without manage', () => {
		state.held = new Set([P.crmLeadsAssign]);
		const page = render();
		expect(page.textContent).toContain('Asha');
		expect(page.textContent).toContain('4110');
		expect(page.querySelector('form')).toBeNull();
		expect(button('Save rules')).toBeUndefined();
		expect(state.pickers).toHaveLength(0);
	});
});

describe('the rules write', () => {
	it('carries its command id, which Go de-duplicates', async () => {
		const { setDistributionRules } = await import('#lib/features/leads/distribution/api.ts');
		const fetch = vi.fn(() => Promise.resolve(new Response(null, { status: 204 })));
		vi.stubGlobal('fetch', fetch);
		const body = {
			rules: [],
			cap_open_leads: null,
			fallback_membership_id: null,
			first_call_hours: null,
			reason: 'r'
		};
		await setDistributionRules(body, 'cmd-1');
		const [, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
		expect(new Headers(init.headers).get('X-Command-Id')).toBe('cmd-1');
		vi.unstubAllGlobals();
	});
});
