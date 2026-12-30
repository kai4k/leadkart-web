/** The report catalogue: every entry has its route, export rule and presets; returns are read by month or quarter. */
import { describe, expect, it } from 'vitest';
import { Gstr1Section } from '#lib/api/generated/contract/schema/Gstr1Section.ts';
import { APPS, appHref, NAV_ROUTES } from '#lib/config/nav.ts';
import { REPORTS } from '#lib/features/reports/report-catalogue.ts';
import {
	GSTR1_SECTION_KEYS,
	gstr1Files,
	returnKind,
	returnPeriods
} from '#lib/features/reports/view-models.ts';
import { PERIOD_PRESETS } from '#lib/utils/period-presets.ts';
import { P } from '#lib/features/auth/permissions.ts';
import { caps } from '../../../support/go-personas.ts';
import { params } from '../../../../src/params.ts';

const admits = (name: 'reportkey' | 'gstr1section', value: string) =>
	(params[name]['~standard'].validate(value) as { issues?: unknown }).issues === undefined;

const reports = APPS.find((a) => a.key === 'reports')!;

describe('report catalogue', () => {
	it('every REPORTS entry has a nav route, export rule and presets that exist', () => {
		const known = PERIOD_PRESETS.map((p) => p.key);
		for (const [key, entry] of Object.entries(REPORTS)) {
			expect(entry.key).toBe(key);
			expect(NAV_ROUTES[entry.route].href).toBe(`/reports/${key}`);
			expect(entry.exportAccess).toBeDefined();
			expect(known).toEqual(expect.arrayContaining([...entry.presets, entry.defaultPreset]));
		}
	});

	it('the reports app opens the catalogue for a holder of reports.sales.view', () => {
		expect(appHref(reports, caps([P.reportsSalesView]))).toBe('/reports');
	});

	it('reportkey admits the report keys only', () => {
		for (const key of ['sales-register', 'day-book', 'purchase-register', 'purchase-lines'])
			expect(admits('reportkey', key)).toBe(true);
		for (const key of ['itc-summary', 'scheduled-drug-sales', 'stock-positions', 'funnels'])
			expect(admits('reportkey', key)).toBe(true);
		for (const key of ['gstr-1', 'gstr-3b', 'targets', 'x'])
			expect(admits('reportkey', key)).toBe(false);
	});
});

describe('GST returns', () => {
	it('gstr1section admits exactly the generated enum, and each has a name', () => {
		for (const section of Gstr1Section.options) expect(admits('gstr1section', section)).toBe(true);
		expect(admits('gstr1section', 'b2x')).toBe(false);
		expect(Object.keys(GSTR1_SECTION_KEYS)).toEqual(Gstr1Section.options);
	});

	it('Q3 of FY 2026-27 is 2026-10-01 to 2026-12-31', () => {
		const [current] = returnPeriods('quarter', '2026-12-25');
		expect(current).toMatchObject({ from: '2026-10-01', to: '2026-12-31' });
		expect(returnKind(current!.from, current!.to)).toBe('quarter');
		expect(returnKind('2026-12-01', '2026-12-31')).toBe('month');
		expect(returnPeriods('month', '2026-03-15')[1]).toMatchObject({
			from: '2026-02-01',
			to: '2026-02-28'
		});
	});

	it('the offline CSV is offered only on a section page', () => {
		const period = { from: '2026-11-01', to: '2026-11-30' };
		const formats = (section?: string) =>
			gstr1Files(section ? { ...period, section } : period).map((f) => f.format);
		expect(formats()).toEqual(['json', 'xlsx']);
		expect(formats('summary')).toEqual(['json', 'xlsx']);
		expect(formats('nil')).toEqual(['json', 'csv', 'xlsx']);
		expect(gstr1Files({ ...period, section: 'nil' })[1]?.params).toEqual({
			...period,
			section: 'nil'
		});
	});
});
