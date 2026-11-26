import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';

vi.mock('$app/state', () => ({
	page: {
		url: new URL('http://localhost/'),
		route: { id: '/operator/audit' },
		data: { capabilities: { person_id: 'p1' } }
	}
}));

const T1 = '00000000-0000-4000-8000-0000000000c1';
const row = (id: string, kind: 'read' | 'write', reason: string, status = 200) => ({
	id,
	kind,
	operator_person_id: '00000000-0000-4000-8000-0000000000b1',
	tenant_id: T1,
	method: kind === 'read' ? 'GET' : 'POST',
	route: kind === 'read' ? 'GET /api/v1/users/{userId}' : 'POST /api/v1/users',
	status,
	reason,
	occurred_at: '2026-11-26T09:00:00Z',
	duration_ms: 5
});

const h = vi.hoisted(() => ({
	items: [] as unknown[],
	lastTenant: null as string | null | undefined
}));
vi.mock('#lib/features/operator/audit/queries.ts', () => ({
	platformAccessInfiniteQuery: (getFilters: () => { tenant: string | null }) => ({
		get items() {
			h.lastTenant = getFilters().tenant;
			return h.items;
		},
		query: { isPending: false, isError: false, error: null, refetch: vi.fn() },
		sentinelRef: null,
		rootRef: null,
		state: 'ready',
		error: null,
		isFetching: false,
		hasNextPage: false,
		isFetchingNextPage: false,
		truncated: false
	})
}));
vi.mock('#lib/features/operator/tenants/index.ts', () => ({
	tenantsListQuery: () => ({
		data: { tenants: [{ id: T1, display_name: 'Acme Pharma', slug: 'acme' }] },
		isPending: false,
		isError: false
	})
}));

import PlatformAccessList from '#lib/features/operator/audit/components/PlatformAccessList.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
	document.body.innerHTML = '';
});
function render() {
	target = document.body.appendChild(document.createElement('div'));
	component = mount(PlatformAccessList, { target });
	flushSync();
}
const text = () => target.textContent?.replace(/\s+/g, ' ') ?? '';

describe('PlatformAccessList', () => {
	it('shows who entered which company, and the reason given', () => {
		h.items = [row('a1', 'read', 'Support ticket 4411')];
		render();
		expect(text()).toContain('Acme Pharma');
		expect(text()).toContain('Support ticket 4411');
	});

	it('says so when nobody has entered a company yet', () => {
		h.items = [];
		render();
		expect(text()).toContain('No platform access yet');
	});

	it('offers no kind chips: Go has no kind filter, and a client filter over the loaded pages would say "nothing matches" while later pages match', () => {
		h.items = [row('a1', 'read', 'looking'), row('a2', 'write', 'fixing a typo')];
		render();
		const buttons = [...target.querySelectorAll<HTMLElement>('button')].map((b) =>
			b.textContent?.trim()
		);
		expect(buttons).not.toContain('Write');
		expect(buttons).not.toContain('Read');
		expect(text()).toContain('looking');
		expect(text()).toContain('fixing a typo');
	});

	it('the company filter is sent to the query, not applied to the loaded rows', () => {
		h.items = [row('a1', 'read', 'looking')];
		render();
		const select = target.querySelector<HTMLSelectElement>('select')!;
		select.value = T1;
		select.dispatchEvent(new Event('change', { bubbles: true }));
		flushSync();
		void text();
		expect(h.lastTenant).toBe(T1);
	});
});
