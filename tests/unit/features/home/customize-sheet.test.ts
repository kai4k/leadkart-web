/**
 * Customize Home and the period switch, mounted; and where a Home number leads: what is saved is what the member
 * arranged at the version they read, a reset asks first, member ids travel as page state and never in the address.
 */
import { flushSync } from 'svelte';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CustomizeHomeSheet from '#lib/features/home/components/CustomizeHomeSheet.svelte';
import HomePeriodSwitch from '#lib/features/home/components/HomePeriodSwitch.svelte';
import { drillLink, handOver } from '#lib/features/home/home-drill-links.ts';
import { periodName } from '#lib/features/home/home-date-period.ts';
import { show, press } from '../../helpers/mount-with-query.ts';
import { shown, until } from '../../helpers/wait.ts';
import { homeSummary } from '../../../support/home-fixtures.ts';
import { OWNER } from '../../../support/go-personas.ts';

const h = vi.hoisted(() => ({
	put: vi.fn(),
	reset: vi.fn(),
	goto: vi.fn(),
	url: new URL('http://localhost/home')
}));
vi.mock('#lib/features/home/api.ts', () => ({ putHomeLayout: h.put, resetHomeLayout: h.reset }));
vi.mock('$app/navigation', () => ({ goto: h.goto, beforeNavigate: vi.fn() }));
vi.mock('$app/state', () => ({ page: { data: {}, url: h.url } }));
vi.mock('$app/paths', async () => ({
	resolve: (await import('../../helpers/kit-resolve.ts')).fillRoute
}));

beforeEach(() => {
	h.put.mockReset().mockResolvedValue({});
	h.reset.mockReset().mockResolvedValue({});
	h.goto.mockReset();
});

const summary = () => ({
	...homeSummary('owner'),
	addable: ['cheques'],
	layout: {
		lanes: [['today', 'approvals'], ['payments_age'], [], []],
		hidden: [],
		reset: false,
		version: 7
	}
});

function open() {
	const onOpenChange = vi.fn();
	show(CustomizeHomeSheet, {
		summary: summary(),
		webCards: new Set(),
		open: true,
		onOpenChange
	});
	return onOpenChange;
}
const card = (key: string) => shown(`[data-testid="customize-${key}"]`);
const button = (row: HTMLElement, name: RegExp) =>
	[...row.querySelectorAll('button')].find((b) => name.test(b.getAttribute('aria-label') ?? ''))!;

describe('Customize Home', () => {
	it('saves the order, column, hidden and added cards at the version read, then closes', async () => {
		const onOpenChange = open();
		const today = await card('today');
		button(today, /down/i).click();
		flushSync();
		(await card('approvals')).querySelector<HTMLElement>('[role="switch"]')!.click();
		flushSync();
		const column = (await card('payments_age')).querySelector('select')!;
		column.value = '2';
		column.dispatchEvent(new Event('change', { bubbles: true }));
		flushSync();
		press('Cheques', document.body);
		await card('cheques');
		press('Save', document.body);

		await until(() => expect(onOpenChange).toHaveBeenCalledWith(false));
		const [kind, body] = h.put.mock.calls[0]!;
		expect(kind).toBe('owner');
		expect(body.version).toBe(7);
		expect(body.hidden).toEqual(['approvals']);
		expect(body.lanes[0].indexOf('approvals')).toBeLessThan(body.lanes[0].indexOf('today'));
		expect(body.lanes[2]).toContain('payments_age');
		expect(body.lanes.flat()).toContain('cheques');
	});

	it('locks the arrangement while it saves, as the sheet closes on the answer', async () => {
		h.put.mockReturnValue(new Promise(() => {}));
		open();
		const toggle = (await card('approvals')).querySelector<HTMLElement>('[role="switch"]')!;
		toggle.click();
		flushSync();
		press('Save', document.body);
		await until(() => expect(toggle.matches(':disabled')).toBe(true));
	});

	it('resets only after the member confirms', async () => {
		const onOpenChange = open();
		await card('today');
		press('Reset', document.body);
		const dialog = await shown('[role="alertdialog"]');
		expect(h.reset).not.toHaveBeenCalled();
		[...dialog.querySelectorAll('button')].find((b) => /reset/i.test(b.textContent ?? ''))!.click();
		await until(() => expect(onOpenChange).toHaveBeenCalledWith(false));
		expect(h.reset).toHaveBeenCalledWith('owner');
		expect(h.put).not.toHaveBeenCalled();
	});
});

describe('the period switch', () => {
	it('puts the chosen range in the address, without a new history entry', async () => {
		show(HomePeriodSwitch, {});
		const select = await shown<HTMLSelectElement>('select');
		select.value = 'last_month';
		select.dispatchEvent(new Event('change', { bubbles: true }));
		expect(h.goto).toHaveBeenCalledWith('/home?period=last_month', {
			replace: true,
			reset: false
		});
	});

	it('names a quarter and a financial year, not their first month', () => {
		expect(periodName('2026-10', 'this_quarter')).not.toBe(periodName('2026-10'));
		expect(periodName('2026-04', 'this_fy')).toContain('2026');
	});
});

describe('where a Home number leads', () => {
	const link = (app: string, filters: Record<string, string[]> = {}, members?: string[]) =>
		drillLink(
			{ app, filters, ...(members ? { page_state: { members } } : {}) } as never,
			OWNER,
			false
		);

	it('opens each app with its own filters', () => {
		expect(link('leads', { owner: ['none'] })?.href).toBe('/leads/unassigned');
		expect(link('leads', { stage: ['new'] })?.href).toBe('/leads?stage=new');
		expect(link('follow_ups', { due: ['overdue'] })?.href).toContain('/leads/followups');
		expect(link('orders', { state: ['packed'] })?.href).toBe('/orders/orders?state=packed');
		expect(link('reports', { report: ['collections'] })?.href).toContain('collections');
		expect(link('reports', { report: ['leaderboard'], metric: ['sales'] })?.href).toBe(
			'/reports/leaderboard?metric=sales'
		);
	});

	it('hands members over on a plain click only; a new tab is the plain link', () => {
		const plain = link('calls')!;
		expect(handOver(plain)).toBeUndefined();

		const withMembers = link('calls', {}, ['m1'])!;
		expect(withMembers.href).not.toContain('m1');
		const click = (init: MouseEventInit) => {
			const e = new MouseEvent('click', { cancelable: true, ...init });
			handOver(withMembers)!(e);
			return e.defaultPrevented;
		};
		expect(click({ ctrlKey: true })).toBe(false);
		expect(click({ button: 1 })).toBe(false);
		expect(h.goto).not.toHaveBeenCalled();
		expect(click({})).toBe(true);
		expect(h.goto).toHaveBeenCalledWith(withMembers.href, { state: { homeMembers: ['m1'] } });
	});
});
