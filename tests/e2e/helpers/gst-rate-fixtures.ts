/**
 * The company's GST rates as Go answers them (`/company/gst-rates`, generated `ListCompanyGstRatesResponse` and
 * `CompanyGstRateChangedDto` through the faker): the list a settings page and an import's Review read, a company whose
 * rates Go is still seeding (policy version 0, empty), and a write's answer. Build them inside a test (the seed is the
 * test's title). Shared by the e2e and a11y specs.
 */
import { fake, type fakeGstRate } from '../../support/fake/playwright.ts';
import {
	CompanyGstRateChangedDto,
	ListCompanyGstRatesResponse
} from '../../../src/lib/api/generated/openapi-zod.ts';
import type { MockFixture } from './mock';

export const GST_RATES = '/api/v1/company/gst-rates';
export const gstRatePath = (id: string) => `${GST_RATES}/${id}`;

/** `GET /company/gst-rates` answering `items` at `policy_version` (3 unless the test says otherwise). */
export function gstRatesList(
	items: ReturnType<typeof fakeGstRate>[],
	policyVersion = 3
): MockFixture {
	return {
		method: 'GET',
		path: GST_RATES,
		status: 200,
		body: fake(ListCompanyGstRatesResponse, { policy_version: policyVersion, items })
	};
}

/** A new company whose rates Go has not seeded yet: version 0, no rate. */
export const gstRatesSettingUp = (): MockFixture => gstRatesList([], 0);

/** A write's answer (201 for an add, 200 for a switch): the rate and the version the policy moved to. */
export function gstRateChanged(
	method: 'POST' | 'PATCH',
	rate: ReturnType<typeof fakeGstRate>,
	policyVersion = 4
): MockFixture {
	return {
		method,
		path: method === 'POST' ? GST_RATES : gstRatePath(rate.id),
		status: method === 'POST' ? 201 : 200,
		body: fake(CompanyGstRateChangedDto, { ...rate, policy_version: policyVersion })
	};
}
