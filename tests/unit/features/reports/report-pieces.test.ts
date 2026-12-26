/** The catalogue shows the cards a caller may open; the return period writes its choice to the URL. */
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { P } from '#lib/features/auth/permissions.ts';
import ReportCatalogue from '#lib/features/reports/components/ReportCatalogue.svelte';
import ReturnPeriodField from '#lib/features/reports/components/ReturnPeriodField.svelte';
import { caps } from '../../../support/go-personas.ts';

const goto = vi.hoisted(() => vi.fn());
vi.mock('$app/state', () => ({
	page: { data: {}, state: {}, url: new URL('http://localhost/reports/gstr-3b') }
}));
vi.mock('$app/navigation', () => ({ beforeNavigate: vi.fn(), goto, replaceState: vi.fn() }));

let app: Record<string, unknown> | undefined;
afterEach(() => {
	if (app) void unmount(app);
	app = undefined;
	document.body.innerHTML = '';
});

const links = () => [...document.querySelectorAll('a')].map((a) => a.getAttribute('href'));

describe('ReportCatalogue', () => {
	it('lists only the reports the caller may open', () => {
		app = mount(ReportCatalogue, {
			target: document.body,
			props: { caps: caps([P.reportsSalesView]), inTenantContext: false }
		});
		flushSync();

		expect(links()).toContain('/reports/sales-register');
		expect(links()).not.toContain('/reports/purchase-register');
	});

	it('offers a caller with no report permission only their own scorecard and place', () => {
		app = mount(ReportCatalogue, {
			target: document.body,
			props: { caps: caps([]), inTenantContext: false }
		});
		flushSync();

		expect(links().filter((href) => href !== '/reports')).toEqual([
			'/reports/performance',
			'/reports/leaderboard'
		]);
	});
});

describe('ReturnPeriodField', () => {
	it('opens the last complete quarter when Quarter is picked', () => {
		app = mount(ReturnPeriodField, {
			target: document.body,
			props: { from: '2026-11-01', to: '2026-11-30' }
		});
		flushSync();

		[...document.querySelectorAll<HTMLButtonElement>('button')]
			.find((b) => b.textContent?.trim() === 'Quarter')!
			.click();
		flushSync();

		expect(goto).toHaveBeenCalledTimes(1);
		expect(String(goto.mock.calls[0]![0])).toMatch(/from=\d{4}-\d{2}-01&to=\d{4}-\d{2}-\d{2}/);
	});
});
