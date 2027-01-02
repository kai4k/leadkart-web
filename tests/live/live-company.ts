/**
 * The company the live suite acts in (flows.ts `COMPANY`) is a fixture the suite provisions itself: a fresh Go database
 * has none. The global setup, signed in as the Super Admin, makes sure an ACTIVE company of that name exists: found by
 * name, activated when it is not active, registered through Go's real API (`POST /tenants`) when missing. Never deleted,
 * and nothing new when it is there.
 *
 * No Playwright import: plain HTTP through `Api` (api.ts), unit-tested in tests/unit/live/live-company.test.ts.
 */
import { answered, asRecord, retryOptions, type Api, type RetryOptions } from './api.ts';
import { runId } from './diagnostics.ts';
import { GST_STATE_OPTIONS } from '../../src/lib/utils/gst-states.ts';
import { newPassword } from './people.ts';

/**
 * The company the suite acts in (flows.ts re-exports it): it is not LeadKart's own `platform` tenant, whose settings
 * the suite never touches. The global setup provisions it (`ensureCompany`).
 */
export const COMPANY = 'Acme Pharma';

/** The second company of multi-company.live.spec.ts: one person works with both (ADR 0079). Provisioned by the global setup. */
export const SECOND_COMPANY = 'Bravo Pharma';

/** This run's company for lead-list-filters.live.spec.ts: a new one, so its lead list holds only that file's leads. */
export const filtersCompany = (): string => `Lead filters ${runId()}`;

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

/** What a company the suite sells from is given when it holds nothing of its own: a state Go knows and a PAN whose letters it accepts. */
const FALLBACK_STATE_CODE = '27';
const FALLBACK_PAN = 'AAPFU0939F';
/** The entity digit and the fixed Z a GSTIN carries after the PAN; the last character is not checked by Go (gst.go). */
const GSTIN_TAIL = '1Z5';
const FALLBACK_PHONE = '+919812345678';

/** What an address the company lacks is filled with (a plain list: the body is a request, not a record). */
const ADDRESS_FALLBACK = [
	['street', '1 Live Road'],
	['city', 'Pune'],
	['district', 'Pune'],
	['pincode', '411001']
] as const;

/** Go's own patterns (common/pan, phone, postaladdress) and a state the picker offers, checked before anything is written. */
const PAN_PATTERN = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const PHONE_PATTERN = /^\+[1-9][0-9]{7,14}$/;
const PINCODE_PATTERN = /^[1-9][0-9]{5}$/;
const stateName = (code: string): string | undefined =>
	GST_STATE_OPTIONS.find((state) => state.value === code)?.label;

const gstinStateOk = (code: string): boolean => stateName(code) !== undefined;

/**
 * Make sure the company can sell: Go refuses a quotation for a company without a GSTIN or a state (the supply's tax is
 * worked out from it), and a fresh company has neither. A company that holds some of it (a hand-edited development
 * database) is built on, never overwritten: its PAN stays and the GSTIN is made on it (Go refuses a PAN that is not the
 * GSTIN's: gstin_pan_mismatch), its state stays and the GSTIN opens with it, a GSTIN it holds names the state it lacks,
 * its phone and address parts stay. Both routes replace, so what else the company holds is sent back as it is.
 *
 * Everything is checked against Go's own patterns first: a company that cannot be built on (a malformed PAN, a state
 * code a GSTIN cannot carry, a bad pincode or phone) throws before one write, naming what to fix in Settings, so no
 * company is left half provisioned by a refused first write. A refused second write says what the first wrote. Called
 * for the company the dispatch spec sells from, not for every company the suite makes.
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
	const refuse = (what: string, fix: string): never => {
		throw new Error(
			`ensureSellingDetails: company ${tenantId} ${what}; fix it in Settings (${fix}) and run again`
		);
	};

	const gstin = text(tenant.gst_number);
	const pan = text(tenant.pan_number);
	const address = asRecord(tenant.admin_address);
	const holdsState = text(address.state_code) !== '';
	const needsGstin = gstin === '';

	// Go stores the state name as typed and requires it, but not its code: a held code stands; else a held GSTIN decides
	// (its prefix, which the name must agree with); else the held name; a company with none of them is given 27
	const heldName = text(address.state);
	const named = GST_STATE_OPTIONS.find(
		(state) => state.label.toLowerCase() === heldName.toLowerCase()
	)?.value;
	if (!holdsState && heldName && !named)
		refuse(`holds the state "${heldName}", which names no GST state`, 'the company state');
	if (!holdsState && gstin && named && named !== gstin.slice(0, 2))
		refuse(
			`holds the state "${heldName}" (${named}) against a GSTIN of state ${gstin.slice(0, 2)}`,
			'the company state or GSTIN'
		);
	const stateCode = text(address.state_code) || gstin.slice(0, 2) || named || FALLBACK_STATE_CODE;
	if ((needsGstin || !holdsState) && !gstinStateOk(stateCode))
		refuse(`has the state code ${stateCode}, which no GSTIN carries`, 'the company state code');
	if (pan && !PAN_PATTERN.test(pan)) refuse('holds a PAN Go would refuse', 'the company PAN');

	const phone = text(tenant.admin_phone, FALLBACK_PHONE);
	if (!PHONE_PATTERN.test(phone)) refuse('holds a phone Go would refuse', 'the admin phone');
	const parts = Object.fromEntries(
		ADDRESS_FALLBACK.map(([field, fallback]) => [field, text(address[field], fallback)])
	);
	if (!PINCODE_PATTERN.test(parts.pincode!))
		refuse('holds a pincode Go would refuse', 'the pincode');

	if (needsGstin) {
		try {
			await answered(
				api,
				'PATCH',
				`/api/v1/tenants/${tenantId}/statutory`,
				{
					gst_number: `${stateCode}${pan || FALLBACK_PAN}${GSTIN_TAIL}`,
					pan_number: pan
				},
				opts
			);
		} catch (error) {
			throw new Error(
				`ensureSellingDetails: company ${tenantId}: Nothing was written. Set the GSTIN in Settings (company profile, statutory) and run again.`,
				{ cause: error }
			);
		}
	}
	if (holdsState) return;
	try {
		await answered(
			api,
			'PATCH',
			`/api/v1/tenants/${tenantId}/admin-contact`,
			{
				phone,
				address: {
					...parts,
					state: stateName(stateCode) ?? heldName,
					state_code: stateCode
				}
			},
			opts
		);
	} catch (error) {
		const written = needsGstin ? 'The GSTIN was written, the state was not' : 'Nothing was written';
		throw new Error(
			`ensureSellingDetails: company ${tenantId}: ${written}. Set the state in Settings (company profile, admin contact) and run again.`,
			{ cause: error }
		);
	}
}

/** Go refuses an invoice from a company without an active drug licence (orders, invoice_commands.go). Adds one only then. */
export async function ensureDrugLicence(
	api: Api,
	tenantId: string,
	options: RetryOptions = {}
): Promise<void> {
	const opts = retryOptions(options);
	const path = `/api/v1/tenants/${tenantId}/drug-licences`;
	const { items } = asRecord((await answered(api, 'GET', path, undefined, opts)).body);
	if (Array.isArray(items) && items.some((l) => asRecord(l).status === 'active')) return;
	await answered(
		api,
		'POST',
		path,
		{
			forms: ['20B', '21B'],
			number: 'LIVE-20B-21B',
			issuing_state_code: FALLBACK_STATE_CODE,
			valid_from: '2024-01-01'
		},
		opts
	);
}
