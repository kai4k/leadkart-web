/**
 * Review's GST tray (`GstRatesTray` over `createGstCheck`): while Go is still seeding the company's rates (the active
 * list reads policy version 0, empty) it says so with a Refresh, and the check holds the commit; once rates are there
 * it names the percents no active rate has and links to the company's GST rates for a caller who may open them. While
 * the rates are unread nothing is said. The sentence is said through a live region that is on the page before the rates
 * arrive (a region inserted with its text is often not announced); the visible tray is a note, not a second live region.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { fake, fakeGstRate } from '../../../support/fake/vitest.ts';
import { ListCompanyGstRatesResponse } from '../../../../src/lib/api/generated/openapi-zod.ts';
import type { GstCheck } from '#lib/features/imports/gst-check.svelte.ts';

const h = vi.hoisted(() => ({
	data: undefined as unknown,
	pending: false,
	error: false,
	enabled: [] as boolean[],
	refetch: vi.fn(),
	held: [] as string[]
}));

vi.mock('#lib/features/company-settings/index.ts', async () => {
	const { gstRatesSettingUp } =
		await import('#lib/features/company-settings/view-models-gst-rates.ts');
	return {
		gstRatesSettingUp,
		activeGstRatesQuery: (enabled: () => boolean) => {
			h.enabled.push(enabled());
			return {
				get data() {
					return h.data;
				},
				// TanStack: a query held back by `enabled` is pending too
				get isPending() {
					return h.pending || !enabled();
				},
				get isError() {
					return h.error;
				},
				isFetching: false,
				refetch: h.refetch
			};
		}
	};
});
vi.mock('#lib/features/auth/index.ts', async () => {
	const { P } = await import('#lib/features/auth/permissions.ts');
	return {
		P,
		session: {
			inTenantContext: false,
			get capabilities() {
				return { permissions: h.held };
			},
			can: (p: string) => h.held.includes(p)
		}
	};
});
vi.mock('#lib/config/nav.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	canSee: (_caps: unknown, route: { href: string }) =>
		route.href === '/settings/tenant/gst-rates' && h.held.includes('company_settings.read')
}));

const { default: GstRatesTray } =
	await import('#lib/features/imports/components/GstRatesTray.svelte');
const { createGstCheck } = await import('#lib/features/imports/gst-check.svelte.ts');

let component: ReturnType<typeof mount> | undefined;
let release: (() => void) | undefined;
let check: GstCheck;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	release?.();
	release = undefined;
	document.body.innerHTML = '';
	h.enabled = [];
	h.pending = false;
	h.error = false;
	h.refetch.mockReset();
});

const active18 = () => [fakeGstRate({ rate_bps: 1800, active: true })];

/** A Review in miniature: the check over the rows' GST % values, and its tray. */
function open(values: string[], list: unknown, held: string[] = []) {
	h.data = list;
	h.held = held;
	release = $effect.root(() => {
		check = createGstCheck(() => values);
	});
	const target = document.body.appendChild(document.createElement('div'));
	component = mount(GstRatesTray, { target, props: { check } });
	flushSync();
}
const tray = (id: string) => document.querySelector(`[data-testid="${id}"]`);
const live = () => document.querySelector('[aria-live="polite"]');
const settingUp = () => String(check.settingUp);
const held = () => String(check.held);

describe('the GST tray of an import Review', () => {
	it('while the rates are being set up: says so, offers Refresh, and holds the commit', () => {
		open(['18'], fake(ListCompanyGstRatesResponse, { policy_version: 0, items: [] }));
		expect(tray('import-gst-setting-up')?.textContent).toContain(
			"Your company's GST rates are still being set up. Try again in a moment."
		);
		expect(tray('import-unrated-gst')).toBeNull();
		expect(settingUp()).toBe('true');
		expect(held()).toBe('true');
		[...document.querySelectorAll('button')]
			.find((b) => b.textContent?.trim() === 'Refresh')!
			.click();
		expect(h.refetch).toHaveBeenCalledOnce();
	});

	it('once seeded: names the percents with no active rate, and holds nothing', () => {
		open(
			['12', '18', '28'],
			fake(ListCompanyGstRatesResponse, { policy_version: 2, items: active18() })
		);
		expect(tray('import-unrated-gst')?.textContent).toContain('GST 12% and 28%');
		expect(tray('import-gst-setting-up')).toBeNull();
		expect(settingUp()).toBe('false');
		expect(held()).toBe('false');
	});

	it('links to the GST rates for a caller who may open them', () => {
		const list = fake(ListCompanyGstRatesResponse, { policy_version: 2, items: active18() });
		open(['12'], list, ['company_settings.read']);
		const link = tray('import-unrated-gst')?.querySelector('a');
		expect(link?.textContent?.trim()).toBe('GST rates');
		expect(link?.getAttribute('href')).toMatch(/\/settings\/tenant\/gst-rates$/);
	});

	it('offers to manage them only to a caller who may change them', () => {
		const list = fake(ListCompanyGstRatesResponse, { policy_version: 2, items: active18() });
		open(['12'], list, ['company_settings.read', 'company_settings.tax.manage']);
		const link = tray('import-unrated-gst')?.querySelector('a');
		expect(link?.textContent?.trim()).toBe('Manage GST rates');
	});

	it('no link for a caller who may not open them', () => {
		open(['12'], fake(ListCompanyGstRatesResponse, { policy_version: 2, items: active18() }));
		expect(tray('import-unrated-gst')?.querySelector('a')).toBeNull();
	});

	it('every percent rated: nothing said', () => {
		open(['18'], fake(ListCompanyGstRatesResponse, { policy_version: 2, items: active18() }));
		expect(tray('import-unrated-gst')).toBeNull();
		expect(tray('import-gst-setting-up')).toBeNull();
	});

	it('the first read on its way: nothing said yet, but the commit waits for it', () => {
		h.pending = true;
		open(['12'], undefined);
		expect(document.querySelector('[role="note"]')).toBeNull();
		expect(live()!.textContent?.trim()).toBe('');
		expect(settingUp()).toBe('false');
		expect(held()).toBe('true');
	});

	it('the live region is on the page, empty, before the rates arrive', () => {
		h.pending = true;
		open(['12'], undefined);
		expect(live()).not.toBeNull();
		expect(live()!.textContent?.trim()).toBe('');
	});

	it('the sentence is said in the live region; the visible tray is a note', () => {
		open(['12', '18'], fake(ListCompanyGstRatesResponse, { policy_version: 2, items: active18() }));
		expect(live()!.textContent).toContain('GST 12%');
		expect(tray('import-unrated-gst')!.getAttribute('role')).toBe('note');
	});

	it('the setting-up sentence is said the same way', () => {
		open(['18'], fake(ListCompanyGstRatesResponse, { policy_version: 0, items: [] }));
		expect(live()!.textContent).toContain('still being set up');
		expect(tray('import-gst-setting-up')!.getAttribute('role')).toBe('note');
	});

	it('rates that cannot be read (a caller who may not): nothing said, nothing held', () => {
		h.error = true;
		open(['12'], undefined);
		expect(document.querySelector('[role="note"]')).toBeNull();
		expect(live()!.textContent?.trim()).toBe('');
		expect(held()).toBe('false');
	});

	it('no GST % to check: the rates are not read at all', () => {
		open([], fake(ListCompanyGstRatesResponse, { policy_version: 0, items: [] }));
		expect(h.enabled).toEqual([false]);
		expect(settingUp()).toBe('false');
		expect(held()).toBe('false');
	});
});
