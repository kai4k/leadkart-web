/**
 * The company choice after the password (ADR 0079, BFF_API_CHANGES 5m part 2), for the specs that reach the picker:
 * two companies of the e2e person, the login's `403 company_choice_required`, and a choice already parked (the
 * `lk_company_choice` cookie the sign-in action sets, with Go's list answer for it) so a spec can open
 * `/choose-company` directly.
 */
import type { BrowserContext } from '@playwright/test';
import {
	CompanyChoiceListResponse,
	CompanyOptionDto,
	ErrorResponse
} from '../../../src/lib/api/generated/contract/auth.ts';
import { fake } from '../../support/fake/playwright.ts';
import { TEST_MEMBERSHIP_ID, TEST_TENANT_ID } from './fake-jwt.ts';
import { registerMocks, type MockFixture } from './mock.ts';
import { appOrigin } from './worker-ports.ts';

/** The company the e2e session is in (`signInAsTier`'s membership and tenant). */
export const ACME = fake(
	CompanyOptionDto,
	{ membership_id: TEST_MEMBERSHIP_ID, tenant_id: TEST_TENANT_ID, company_name: 'Acme Pharma' },
	{ seed: 'company-choice:acme' }
);
/** The other company the same person works with. */
export const BETA = fake(
	CompanyOptionDto,
	{
		membership_id: '00000000-0000-4000-8000-000000000b02',
		tenant_id: '00000000-0000-4000-8000-000000000002',
		company_name: 'Beta Labs'
	},
	{ seed: 'company-choice:beta' }
);

/** Go's opaque token: the spec only checks that it travels back unchanged. */
export const CHOICE_TOKEN = 'e2e-company-choice-token';
const inFiveMinutes = () => new Date(Date.now() + 300_000).toISOString();

/** The login refusing to open a session until a company is chosen. */
export function companyChoiceRequired(companies = [ACME, BETA]): MockFixture {
	return {
		method: 'POST',
		path: '/api/v1/auth/login',
		status: 403,
		body: fake(ErrorResponse, {
			status: 403,
			error: 'company_choice_required',
			company_choice_token: CHOICE_TOKEN,
			expires_at: inFiveMinutes(),
			companies
		})
	};
}

/** Go's list for the parked token. */
export function companyList(companies = [ACME, BETA]): MockFixture {
	return {
		method: 'POST',
		path: '/api/v1/auth/login/companies',
		status: 200,
		body: fake(CompanyChoiceListResponse, { companies, expires_at: inFiveMinutes() })
	};
}

/** A choice already parked in the browser (what the sign-in action leaves), and Go's list for it. */
export async function parkCompanyChoice(
	context: BrowserContext,
	companies = [ACME, BETA]
): Promise<void> {
	await context.addCookies([
		{
			name: 'lk_company_choice',
			value: CHOICE_TOKEN,
			// as the sign-in action sets it: the picker's path only (a `url` would give Path=/)
			domain: new URL(appOrigin()).hostname,
			path: '/choose-company',
			httpOnly: true,
			sameSite: 'Strict'
		}
	]);
	await registerMocks([companyList(companies)]);
}
