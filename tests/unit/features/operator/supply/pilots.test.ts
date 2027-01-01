import { QueryClient } from '@tanstack/svelte-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '#lib/api/bff-client.ts';
import { NotFoundError } from '#lib/api/api-errors.ts';
import { EntitlementDto } from '#lib/api/generated/contract/platform.ts';
import { P } from '#lib/features/auth/index.ts';
import { pilotsFirstScreen } from '#lib/features/operator/supply/first-screen.ts';
import { getEntitlement, setEntitlement } from '#lib/features/operator/supply/api.ts';
import { entitlementSchema, setEntitlementSchema } from '#lib/features/operator/supply/schemas.ts';
import {
	entitlementBody,
	entitlementValues,
	pilotEntry,
	pilotListParams,
	toPilotRow
} from '#lib/features/operator/supply/view-models.ts';
import { supplyKeys } from '#lib/features/operator/supply/queries.ts';
import { supplySectionViews } from '#lib/features/operator/supply/views.ts';
import { fake } from '../../../../support/fake/vitest.ts';

const entitlement = (over: Record<string, unknown> = {}) =>
	entitlementSchema.parse({
		...fake(EntitlementDto),
		company_name: 'Acme Pharma',
		slug: 'acme',
		mode: 'complimentary',
		allowance_total: 25,
		allowance_used: 4,
		allowance_left: 21,
		ends_on: '2027-03-31',
		daily_cap: null,
		used_today: 1,
		...over
	});

afterEach(() => vi.restoreAllMocks());

describe('pilots', () => {
	it('set a 50-lead allowance ending 31 Mar', async () => {
		const values = {
			...entitlementValues(null),
			allowance_total: 50,
			ends_on: '2027-03-31',
			reason: ' Pilot agreed '
		};
		expect(setEntitlementSchema.safeParse(values).success).toBe(true);
		const body = entitlementBody(values);
		expect(body).toEqual({
			mode: 'complimentary',
			allowance_total: 50,
			ends_on: '2027-03-31',
			daily_cap: null,
			reason: 'Pilot agreed'
		});

		const put = vi.spyOn(api, 'putResource').mockResolvedValue(null);
		await setEntitlement('a b', body);
		expect(put).toHaveBeenCalledWith(
			'/v1/platform/lead-entitlements/a%20b',
			body,
			entitlementSchema
		);
	});

	it('unlimited hides the number', () => {
		const values = entitlementValues(entitlement({ allowance_total: null, allowance_left: null }));
		expect(values.allowance).toBe('unlimited');
		expect(entitlementBody({ ...values, allowance_total: 9, reason: 'x' }).allowance_total).toBe(
			null
		);
		expect(entitlementValues(entitlement()).allowance).toBe('limited');
		expect(toPilotRow(entitlement({ allowance_total: null, allowance_left: null })).left).toBe(
			'Unlimited'
		);
	});

	it('the form needs a reason', () => {
		const values = { ...entitlementValues(entitlement()), reason: '  ' };
		const paths = (v: typeof values) =>
			setEntitlementSchema.safeParse(v).error?.issues.map((i) => i.path[0]);
		expect(paths(values)).toEqual(['reason']);
		expect(paths({ ...values, reason: 'x', allowance_total: null })).toEqual(['allowance_total']);
		expect(paths({ ...values, reason: 'x', allowance: 'unlimited', allowance_total: null })).toBe(
			undefined
		);
	});

	it('the pilots row enters the scope by slug on the Marketplace page', () => {
		const row = entitlement();
		const entry = pilotEntry(row);
		expect(entry).toEqual([
			{ slug: 'acme', display_name: 'Acme Pharma' },
			'operator/scope/marketplace'
		]);
		expect(JSON.stringify(entry)).not.toContain(row.tenant_id);
	});

	it('a company with no account yet reads as none', async () => {
		vi.spyOn(api, 'get').mockRejectedValue(
			Object.assign(new NotFoundError('not found'), { code: 'tenant_not_found' })
		);
		await expect(getEntitlement('t')).resolves.toBe(null);
	});

	it('Pilots is listed only for who manages entitlements and may view companies', () => {
		const hrefs = (...held: string[]) =>
			supplySectionViews((...wanted: string[]) => wanted.some((p) => held.includes(p))).map(
				(v) => v.href
			);
		expect(hrefs(P.platformLeadEntitlementsManage, P.platformTenantsView)).toEqual([
			'/supply/pilots'
		]);
		expect(hrefs(P.platformLeadEntitlementsManage)).toEqual([]);
		expect(hrefs(P.platformUnverifiedContactsManage)).not.toContain('/supply/pilots');
	});
});

describe('the Pilots first screen', () => {
	const seed = (search: string, permissions: string[]) => {
		const get = vi.spyOn(api, 'get').mockResolvedValue({ items: [], has_more: false });
		const seeds = pilotsFirstScreen({
			data: { capabilities: { effective_permissions: permissions } },
			url: new URL(`http://localhost/supply/pilots${search}`),
			via: { fetch: vi.fn() }
		} as unknown as Parameters<typeof pilotsFirstScreen>[0]);
		return { get, seeds };
	};

	it('reads with the filters and sort the URL holds, refusing values Go would', async () => {
		const { seeds } = seed('?mode=paid&mode=bogus&ended=true&sort=ends_on:asc', [
			P.platformLeadEntitlementsManage,
			P.platformTenantsView
		]);
		expect(seeds).toHaveLength(1);
		const client = new QueryClient();
		const prefetch = vi.spyOn(client, 'prefetchInfiniteQuery').mockResolvedValue();
		await seeds[0]!.prefetch(client);
		expect(prefetch.mock.calls[0]?.[0].queryKey).toEqual(
			supplyKeys.pilots(
				pilotListParams({ mode: ['paid'], ended: 'true' }, undefined, 'ends_on:asc')
			)
		);
	});

	it('reads nothing without both permissions', () => {
		const { seeds, get } = seed('', [P.platformLeadEntitlementsManage]);
		expect(seeds).toEqual([]);
		expect(get).not.toHaveBeenCalled();
	});
});
