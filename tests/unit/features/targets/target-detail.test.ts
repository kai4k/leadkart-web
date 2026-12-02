/**
 * One member's target in the detail pane: the four numbers are the member's own, the per-day pace and the days left
 * exist only for the month under way, the product lines show boxes sold of asked, the versions are read only for one
 * month of a plan that exists, and the related link carries the range (never a member) into the Orders app.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';

const h = vi.hoisted(() => ({
	history: undefined as unknown,
	keys: [] as unknown[]
}));
vi.mock('$app/paths', async () => ({
	resolve: (await import('../../helpers/kit-resolve.ts')).fillRoute
}));
const queries = vi.hoisted(() => ({
	targetHistoryQuery: (getKey: () => unknown) => {
		h.keys.push(getKey());
		return {
			get data() {
				return h.history;
			}
		};
	}
}));
vi.mock('#lib/features/targets/queries.ts', () => queries);
vi.mock('#lib/features/targets/queries', () => queries);

import TargetDetail from '#lib/features/targets/components/TargetDetail.svelte';
import type { TargetNode } from '#lib/features/targets/schemas.ts';
import {
	SalesTargetNode,
	SalesTargetProduct,
	SalesTargetVersion
} from '#lib/api/generated/index.ts';
import { formatMoney } from '#lib/utils/format.ts';
import { fake } from '../../../support/fake/vitest.ts';

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const node = (over: Record<string, unknown> = {}): TargetNode =>
	fake(SalesTargetNode, {
		membership_id: U(1),
		name: 'Priya Nair',
		active: true,
		target_paise: 10_000_000,
		achieved_paise: 4_000_000,
		version: 0,
		products: [],
		...over
	});

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	h.history = undefined;
	h.keys = [];
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});

function render(n: TargetNode, range = { from: '2026-11', to: '2026-11' }, day = 20) {
	component = mount(TargetDetail as never, {
		target,
		props: { node: n, range, calendar: { thisMonth: '2026-11', day } }
	});
	flushSync();
}
const text = () => target.textContent ?? '';

describe('the four numbers', () => {
	it('target, achieved, to go and the pace each remaining day has to bring in', () => {
		render(node());
		expect(text()).toContain(formatMoney(10_000_000));
		expect(text()).toContain(formatMoney(4_000_000));
		expect(text()).toContain(formatMoney(6_000_000));
		// 30 days in November, day 20: 10 left; 6,000,000 paise over 10 days
		expect(text()).toContain(formatMoney(600_000));
		expect(text()).toContain('10 days left');
	});

	it('one day left says "day", not "days"', () => {
		render(node(), { from: '2026-11', to: '2026-11' }, 29);
		expect(text()).toContain('1 day left');
	});

	it('no target set reads as dashes, and the pace has nothing to say', () => {
		render(node({ target_paise: null, achieved_paise: 100 }));
		expect(text()).toContain('—');
		expect(text()).toMatch(/Per day needed\s*—/);
		expect(text()).toMatch(/To go\s*—/);
		expect(text()).toContain(formatMoney(100));
	});

	it('a month that is not the one under way has no daily pace or days left', () => {
		render(node(), { from: '2026-10', to: '2026-10' });
		expect(text()).not.toMatch(/days? left/);
		expect(text()).toContain('October');
		expect(text()).toMatch(/Per day needed\s*—/);
	});

	it('a quarter is named as one and has no daily pace', () => {
		render(node(), { from: '2026-10', to: '2026-12' });
		expect(text()).toContain('This quarter');
		expect(text()).not.toMatch(/days? left/);
	});

	it('a target met is nothing to go, not negative', () => {
		render(node({ target_paise: 1_000_000, achieved_paise: 2_000_000 }));
		expect(text()).toContain(formatMoney(0));
	});
});

describe('the header', () => {
	it('names the member; a member who left says so', () => {
		render(node({ active: false }));
		expect(text()).toContain('Priya Nair');
		expect(text()).toContain('Left the company');
	});

	it('an active member carries no such badge', () => {
		render(node());
		expect(text()).not.toContain('Left the company');
	});
});

describe('where the numbers come from', () => {
	it('links the orders placed in the month, with no member in the address', () => {
		render(node());
		const link = [...target.querySelectorAll<HTMLAnchorElement>('a')].find((a) =>
			a.textContent?.includes('Orders placed')
		)!;
		const href = link.getAttribute('href')!;
		expect(href).toContain('placed_from=2026-11-01');
		expect(href).toContain('placed_to=2026-11-30');
		expect(href).not.toContain(U(1));
	});

	it('a quarter links the whole range', () => {
		render(node(), { from: '2026-10', to: '2026-12' });
		const href = target
			.querySelector<HTMLAnchorElement>('a[href*="placed_from"]')!
			.getAttribute('href')!;
		expect(href).toContain('placed_from=2026-10-01');
		expect(href).toContain('placed_to=2026-12-31');
	});
});

describe('the product lines', () => {
	it('show boxes sold of the boxes asked; a product without a name shows its id', () => {
		render(
			node({
				products: [
					fake(SalesTargetProduct, {
						product_id: U(7),
						name: 'Cefixime 200',
						target_qty: 40,
						sold_qty: 12
					}),
					fake(SalesTargetProduct, {
						product_id: U(8),
						name: undefined,
						target_qty: 5,
						sold_qty: 0
					})
				]
			})
		);
		const items = [...target.querySelectorAll('[data-testid="target-products"] li')];
		expect(items).toHaveLength(2);
		expect(items[0]!.textContent).toContain('Cefixime 200');
		expect(items[0]!.textContent).toContain('12 of 40 boxes');
		expect(items[1]!.textContent).toContain(U(8));
	});

	it('a member with none has no products section', () => {
		render(node({ products: [] }));
		expect(target.querySelector('[data-testid="target-products"]')).toBeNull();
	});
});

describe('the versions', () => {
	it('are read for one month of a plan that exists', () => {
		render(node({ version: 3 }));
		expect(h.keys.at(-1)).toEqual({ membershipId: U(1), period: '2026-11' });
	});

	it('are not read before a plan exists, or across a quarter', () => {
		render(node({ version: 0 }));
		expect(h.keys.at(-1)).toBeNull();
		unmount(component!);
		render(node({ version: 3 }), { from: '2026-10', to: '2026-12' });
		expect(h.keys.at(-1)).toBeNull();
	});

	it('list each version with who changed it and why; a support change says Support', () => {
		h.history = {
			versions: [
				fake(SalesTargetVersion, {
					version: 2,
					value_paise: 9_000_000,
					changed_by_name: 'Amit Shah',
					reason: 'Raised after the launch'
				}),
				fake(SalesTargetVersion, {
					version: 1,
					value_paise: null,
					changed_by_name: undefined,
					reason: undefined
				})
			]
		};
		render(node({ version: 2 }));
		const items = [...target.querySelectorAll('[data-testid="target-versions"] li')];
		expect(items).toHaveLength(2);
		expect(items[0]!.textContent).toContain(`v2: ${formatMoney(9_000_000)}`);
		expect(items[0]!.textContent).toContain('Raised after the launch');
		expect(items[0]!.textContent).toContain('Amit Shah');
		expect(items[1]!.textContent).toContain('v1: —');
		expect(items[1]!.textContent).toContain('Support');
	});

	it('an empty history shows no section', () => {
		h.history = { versions: [] };
		render(node({ version: 1 }));
		expect(target.querySelector('[data-testid="target-versions"]')).toBeNull();
	});
});
