/** ReportPage over a faked read: the too-large tray, the empty period and the phone cards. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { ApiError } from '#lib/api/api-errors.ts';

const h = vi.hoisted(() => ({ phone: false, query: {} as Record<string, unknown> }));

vi.mock('$app/state', async () => {
	const { createReactiveUrlPage } = await import('../helpers/reactive-page.svelte.ts');
	return { page: createReactiveUrlPage(new URL('http://localhost/reports/sales-register')) };
});
vi.mock('$app/paths', async () => ({
	resolve: (await import('../helpers/kit-resolve.ts')).fillRoute
}));
const goto = vi.hoisted(() => vi.fn(async () => {}));
vi.mock('$app/navigation', () => ({ goto }));
vi.mock('#lib/features/reports/queries.ts', () => ({ reportQuery: () => h.query }));
vi.mock('#lib/features/reports/queries', () => ({ reportQuery: () => h.query }));
vi.mock('#lib/layouts/shell-bottom-slot.svelte.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	usePhoneShell: () => ({ current: h.phone })
}));

import ReportPage from '#lib/features/reports/components/ReportPage.svelte';
import type { ReportEntry } from '#lib/features/reports/view-models.ts';
import { groupedReport, salesReport } from '../features/reports/report-fixtures';
import { persona } from '../../support/go-personas.ts';

const entry: ReportEntry = {
	key: 'sales-register',
	route: 'reportsTargets',
	group: 'sales',
	path: '/v1/orders/reports/sales-registers',
	exportAccess: { kind: 'authenticated' },
	presets: ['last-month'],
	defaultPreset: 'last-month',
	filters: []
};

let component: Record<string, unknown> | undefined;
afterEach(async () => {
	if (component) await unmount(component);
	component = undefined;
	document.body.innerHTML = '';
	h.phone = false;
});

function render(state: { data?: unknown; error?: unknown }, shown: ReportEntry = entry) {
	h.query = {
		data: state.data,
		error: state.error ?? null,
		isPending: false,
		isError: !!state.error,
		isFetching: false,
		refetch: vi.fn()
	};
	component = mount(ReportPage, {
		target: document.body,
		props: {
			entry: shown,
			query: {},
			caps: persona({ grants: [] }),
			inTenantContext: false
		}
	});
	flushSync();
	return document.body;
}

describe('ReportPage', () => {
	it.each(['company_not_gst_registered', 'gstin_mismatch'])(
		'%s shows the tray, not the error block',
		(code) => {
			const body = render({ error: new ApiError(422, 'trace', code) });
			expect(body.querySelector('[data-slot="alert"]')).not.toBeNull();
			expect(body.textContent).not.toContain('Try again');
		}
	);

	it('shows the tray, not a table, on report_too_large', () => {
		const body = render({
			error: Object.assign(new ApiError(422, 'trace', 'report_too_large'), {
				copyValues: { max_rows: '5000' }
			})
		});
		expect(body.textContent).toContain('choose a shorter period');
		expect(body.querySelector('table')).toBeNull();
	});

	it('shows EmptyState for zero rows and still offers Export', () => {
		const body = render({ data: salesReport(0) });
		expect(body.textContent).toContain('Nothing in this period');
		expect(body.textContent).toContain('Export');
	});

	it.each([false, true])('a grouped row opens its records (phone: %s)', (phone) => {
		h.phone = phone;
		const body = render(
			{ data: groupedReport() },
			{ ...entry, pickers: [{ key: 'customer_id', label: 'Customer' }] }
		);
		expect(body.textContent).toContain('Compared with 1 Oct 2026 to 31 Oct 2026');
		const open = [...body.querySelectorAll('button')].find((b) =>
			b.textContent?.includes('Acme Pharma')
		);
		open!.click();
		expect(goto).toHaveBeenLastCalledWith('/reports/sales-register');
	});

	it('draws a table on a wide screen and cards of priority-1 columns on a phone', () => {
		const wide = render({ data: salesReport() });
		expect(wide.querySelector('main table, table')).not.toBeNull();
		void unmount(component!);
		component = undefined;
		document.body.innerHTML = '';
		h.phone = true;
		const body = render({ data: salesReport() });
		const list = body.querySelector('ul[aria-label="Sales register"]');
		expect(list?.textContent).toContain('INV-1');
		expect(list?.textContent).toContain('₹1,500.00');
		expect(list?.textContent).not.toContain('18 Nov 2026');
	});

	it('offers the two files Go writes: paper comes from Print', async () => {
		render(
			{ data: salesReport() },
			{ ...entry, framework: { columns: ['total'], totals: ['total'] } }
		);
		const trigger = [...document.body.querySelectorAll('button')].find(
			(b) => b.textContent?.trim() === 'Export'
		)!;
		trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
		await vi.waitFor(() =>
			expect(document.body.querySelectorAll('[role="menuitem"]').length).toBeGreaterThan(0)
		);
		const names = [...document.body.querySelectorAll('[role="menuitem"]')].map((item) =>
			item.textContent?.trim()
		);
		expect(names).toHaveLength(2);
		expect(names.join()).not.toContain('PDF');
	});
});
