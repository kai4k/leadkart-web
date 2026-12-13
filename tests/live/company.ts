/**
 * The company the live suite acts in (flows.ts `COMPANY`) is a fixture the suite provisions itself: a fresh Go database
 * has none. The global setup, signed in as the Super Admin, makes sure an ACTIVE company of that name exists: found by
 * name, activated when it is not active, registered through Go's real API (`POST /tenants`) when missing. Never deleted,
 * and nothing new when it is there.
 *
 * No Playwright import: plain HTTP through `Api` (api.ts), unit-tested in tests/unit/live/company.test.ts.
 */
import { answered, asRecord, retryOptions, type Api, type RetryOptions } from './api.ts';
import { newPassword } from './people.ts';

/**
 * The company the suite acts in (flows.ts re-exports it): it is not LeadKart's own `platform` tenant, whose settings
 * the suite never touches. The global setup provisions it (`ensureCompany`).
 */
export const COMPANY = 'Acme Pharma';

/** The second company of multi-company.live.spec.ts: one person works with both (ADR 0079). Provisioned by the global setup. */
export const SECOND_COMPANY = 'Bravo Pharma';

/** The company's slug: lowercase letters and digits, one hyphen between words (`Acme Pharma` is `acme-pharma`). */
export const slugOf = (name: string): string =>
	name
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');

/** The id of the company named `name` (its display or legal name, exactly) and whether it is active, read page after page; null when none. */
async function findCompany(
	api: Api,
	name: string,
	opts: Required<RetryOptions>
): Promise<{ id: string; active: boolean } | null> {
	let cursor: string | undefined;
	do {
		const query = `q=${encodeURIComponent(name)}&page_size=100${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`;
		const page = asRecord(
			(await answered(api, 'GET', `/api/v1/platform/tenants?${query}`, undefined, opts)).body
		);
		for (const tenant of Array.isArray(page.tenants) ? page.tenants : []) {
			const { id, status, display_name: display, legal_name: legal } = asRecord(tenant);
			if (
				typeof id === 'string' &&
				typeof status === 'string' &&
				(display === name || legal === name)
			)
				return { id, active: status === 'active' };
		}
		cursor =
			page.has_more === true && typeof page.next_cursor === 'string' ? page.next_cursor : undefined;
	} while (cursor);
	return null;
}

/**
 * Make sure an active company named `name` exists, as the signed-in Super Admin. Returns its id. A new company gets a
 * first admin with a random password nobody keeps (the suite enters the company as an operator, never as that admin).
 */
export async function ensureCompany(
	api: Api,
	name: string,
	options: RetryOptions = {}
): Promise<string> {
	const opts = retryOptions(options);
	const found = await findCompany(api, name, opts);
	if (found) {
		if (!found.active)
			await answered(api, 'POST', `/api/v1/tenants/${found.id}/activate`, undefined, opts);
		return found.id;
	}
	const slug = slugOf(name);
	const created = await answered(
		api,
		'POST',
		'/api/v1/tenants',
		{
			slug,
			legal_name: name,
			display_name: name,
			admin_email: `owner@${slug}.local`,
			admin_password: newPassword(),
			admin_first_name: 'Live',
			admin_last_name: 'Owner'
		},
		opts
	);
	const id = asRecord(created.body).tenant_id;
	if (typeof id !== 'string') throw new Error('POST /api/v1/tenants answered no tenant_id');
	return id;
}

/** A GSTIN Go's validator accepts (Maharashtra, `27`): a quotation is priced from the company's state, an invoice names it. */
const LIVE_GSTIN = '27AAPFU0939F1ZV';

/** What an address the company lacks is filled with (a plain list: the body is a request, not a record). */
const ADDRESS_FALLBACK = [
	['street', '1 Live Road'],
	['city', 'Pune'],
	['district', 'Pune'],
	['state', 'Maharashtra'],
	['pincode', '411001']
] as const;

/**
 * Make sure the company can sell: Go refuses a quotation for a company without a GSTIN or a state (the supply's tax is
 * worked out from it), and a fresh company has neither. Only what is missing is written, and what else the company
 * holds is sent back as it is (both routes replace). Called for the company the dispatch spec sells from, not for every
 * company the suite makes.
 */
export async function ensureSellingDetails(
	api: Api,
	tenantId: string,
	options: RetryOptions = {}
): Promise<void> {
	const opts = retryOptions(options);
	const tenant = asRecord(
		(await answered(api, 'GET', `/api/v1/tenants/${tenantId}`, undefined, opts)).body
	);
	const text = (v: unknown, fallback = ''): string => (typeof v === 'string' && v ? v : fallback);
	if (!text(tenant.gst_number))
		await answered(
			api,
			'PATCH',
			`/api/v1/tenants/${tenantId}/statutory`,
			{
				gst_number: LIVE_GSTIN,
				pan_number: text(tenant.pan_number),
				drug_licence_number: text(tenant.drug_licence_number)
			},
			opts
		);
	const address = asRecord(tenant.admin_address);
	if (!text(address.state_code))
		await answered(
			api,
			'PATCH',
			`/api/v1/tenants/${tenantId}/admin-contact`,
			{
				phone: text(tenant.admin_phone, '+919812345678'),
				address: {
					...Object.fromEntries(
						ADDRESS_FALLBACK.map(([field, fallback]) => [field, text(address[field], fallback)])
					),
					state_code: '27'
				}
			},
			opts
		);
}
