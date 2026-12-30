/**
 * The company GST rates gateway (`/v1/company/gst-rates`): the whole list for settings, the active rates for a product's
 * picker and an import's Review, an add that answers the rate, and a switch that is a PATCH of `active` with its reason
 * (a rate is never deleted). Go's field refusals arrive as a typed `ValidationError` keyed by field.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ValidationError } from '#lib/api/api-errors.ts';
import { addGstRate, listGstRates, setGstRateActive } from '#lib/features/company-settings/api.ts';
import { fake, fakeGstRate } from '../../../support/fake/vitest.ts';
import {
	CompanyGstRateChangedDto,
	CreateCompanyGstRateRequest,
	ListCompanyGstRatesResponse
} from '../../../../src/lib/api/generated/openapi-zod.ts';

afterEach(() => vi.unstubAllGlobals());

function answer(status: number, body?: unknown) {
	const fetchMock = vi.fn().mockResolvedValue(
		body === undefined
			? new Response(null, { status })
			: new Response(JSON.stringify(body), {
					status,
					headers: { 'content-type': 'application/json' }
				})
	);
	vi.stubGlobal('fetch', fetchMock);
	return fetchMock;
}
const urlOf = (f: ReturnType<typeof answer>) => String(f.mock.calls[0]![0]);
const initOf = (f: ReturnType<typeof answer>) => f.mock.calls[0]![1] as RequestInit;

const RATE_ID = '00000000-0000-4000-8000-0000000009a1';

describe('company GST rates gateway', () => {
	it('settings read every rate, active or not, with the policy version', async () => {
		const f = answer(
			200,
			fake(ListCompanyGstRatesResponse, {
				policy_version: 7,
				items: [fakeGstRate({ id: RATE_ID, rate_bps: 1800, active: false })]
			})
		);
		const list = await listGstRates();
		expect(urlOf(f)).toBe('/api/v1/company/gst-rates');
		expect(list.policy_version).toBe(7);
		expect(list.items[0]).toMatchObject({ id: RATE_ID, rate_bps: 1800, active: false });
	});

	it("a product's picker and an import's Review read the active rates only", async () => {
		const f = answer(200, fake(ListCompanyGstRatesResponse, { policy_version: 0, items: [] }));
		const list = await listGstRates({ active: true });
		expect(urlOf(f)).toBe('/api/v1/company/gst-rates?active=true');
		expect(list).toMatchObject({ policy_version: 0, items: [] });
	});

	it('an add posts the slab, the confirmation and the reason, and answers the rate', async () => {
		const f = answer(
			201,
			fake(CompanyGstRateChangedDto, { id: RATE_ID, rate_bps: 500, policy_version: 8 })
		);
		const body = fake(CreateCompanyGstRateRequest, { rate_bps: 500, reason: 'Medicines at 5%' });
		const added = await addGstRate(body);
		expect(urlOf(f)).toBe('/api/v1/company/gst-rates');
		expect(initOf(f).method).toBe('POST');
		expect(JSON.parse(String(initOf(f).body))).toMatchObject({
			rate_bps: 500,
			reason: 'Medicines at 5%'
		});
		expect(added).toMatchObject({ id: RATE_ID, rate_bps: 500, policy_version: 8 });
	});

	it('a switch is a PATCH of active with the reason; never a delete', async () => {
		const f = answer(
			200,
			fake(CompanyGstRateChangedDto, { id: RATE_ID, active: false, policy_version: 9 })
		);
		const after = await setGstRateActive(RATE_ID, false, 'Retired slab');
		expect(urlOf(f)).toBe(`/api/v1/company/gst-rates/${RATE_ID}`);
		expect(initOf(f).method).toBe('PATCH');
		expect(JSON.parse(String(initOf(f).body))).toEqual({ active: false, reason: 'Retired slab' });
		expect(after).toMatchObject({ id: RATE_ID, active: false });
	});

	it('a switch the caller may not read back answers null (204)', async () => {
		answer(204);
		await expect(setGstRateActive(RATE_ID, true, 'Back in use')).resolves.toBeNull();
	});

	it("Go's field refusals are a ValidationError keyed by field", async () => {
		answer(422, {
			error: 'validation_failed',
			errors: { label: ['duplicate'], confirmed_on: ['in_future'] }
		});
		const err = await addGstRate({
			rate_bps: 1800,
			label: 'GST 18%',
			confirmed_by: 'Anita Rao',
			confirmed_on: '2099-01-01',
			reason: 'x'
		}).catch((e: unknown) => e);
		expect(err).toBeInstanceOf(ValidationError);
		expect((err as ValidationError).fields).toEqual({
			label: 'duplicate',
			confirmed_on: 'in_future'
		});
	});
});
