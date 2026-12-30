import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '#lib/api/bff-client.ts';
import { CatalogueLeadDto, ContactDetailDto } from '#lib/api/generated/contract/platform.ts';
import { P } from '#lib/features/auth/index.ts';
import { listEntitlements, listTiers, logCall } from '#lib/features/operator/supply/api.ts';
import {
	contactDetailSchema,
	reverifySchema,
	setEntitlementSchema,
	catalogueLeadSchema
} from '#lib/features/operator/supply/schemas.ts';
import { contactActions, listingActions } from '#lib/features/operator/supply/view-models.ts';
import { canReadPilots, supplySectionViews } from '#lib/features/operator/supply/views.ts';
import { fake } from '../../../../support/fake/vitest.ts';

afterEach(() => vi.restoreAllMocks());

const holding =
	(...held: string[]) =>
	(...wanted: string[]) =>
		wanted.some((p) => held.includes(p));

describe('the tiers read', () => {
	it('goes through the transport it is given, so the server render seeds it', async () => {
		const get = vi.spyOn(api, 'get').mockResolvedValue([]);
		const via = { fetch: vi.fn() } as unknown as Parameters<typeof listTiers>[1];
		await listTiers(undefined, via);
		expect(get.mock.calls[0]?.[2]).toMatchObject({ via });
	});
});

describe('Pilots needs both the entitlements and the companies permission', () => {
	it.each([P.platformLeadEntitlementsManage, P.platformTenantsView])(
		'is not offered with %s alone',
		(only) => {
			expect(canReadPilots(holding(only))).toBe(false);
			expect(supplySectionViews(holding(only)).map((v) => v.href)).not.toContain('/supply/pilots');
		}
	);

	it('is offered with both', () => {
		const both = holding(P.platformLeadEntitlementsManage, P.platformTenantsView);
		expect(supplySectionViews(both).map((v) => v.href)).toEqual(['/supply/pilots']);
	});

	it('is searched by company name', async () => {
		const get = vi.spyOn(api, 'get').mockResolvedValue({ items: [], has_more: false });
		await listEntitlements({ q: 'Acme' });
		expect(get.mock.calls[0]?.[2]).toMatchObject({ query: { q: 'Acme' } });
	});
});

describe('logging a call', () => {
	it('carries the command id Go replays a lost answer from', async () => {
		const post = vi.spyOn(api, 'postResource').mockResolvedValue(null);
		await logCall('c1', { outcome: 'no_answer' }, 'id-1');
		expect(post.mock.calls[0]?.[3]).toEqual({ headers: { 'X-Command-Id': 'id-1' } });
	});
});

describe('actions', () => {
	const contact = (over: Record<string, unknown>) =>
		contactDetailSchema.parse({
			...fake(ContactDetailDto),
			state: 'new',
			publishing: false,
			platform_lead_id: null,
			...over
		});

	it('a do-not-contact number can still be rejected', () => {
		expect(contactActions(contact({ do_not_contact: true }))).toMatchObject({
			reject: true,
			liftDnc: true,
			call: false,
			verify: false
		});
		expect(contactActions(contact({ state: 'rejected', do_not_contact: true })).reject).toBe(false);
	});

	it('editing a listing is not an action that varies', () => {
		const lead = catalogueLeadSchema.parse(fake(CatalogueLeadDto));
		expect(listingActions(lead)).not.toHaveProperty('edit');
	});
});

describe('form schemas', () => {
	it('re-verify takes the switch as it is and refuses it off', () => {
		expect(
			reverifySchema.safeParse({ consent_given: false, notes: '' }).error?.issues
		).toMatchObject([{ path: ['consent_given'], message: 'form.errors.consentRequired' }]);
		expect(reverifySchema.safeParse({ consent_given: true, notes: '' }).success).toBe(true);
	});

	it('a limited allowance names the missing count along with the missing reason', () => {
		const res = setEntitlementSchema.safeParse({
			mode: 'complimentary',
			allowance: 'limited',
			allowance_total: null,
			ends_on: '',
			daily_cap: null,
			reason: ''
		});
		expect(res.error?.issues.map((i) => i.path[0]).sort()).toEqual(['allowance_total', 'reason']);
	});
});
