/**
 * Gateway for the company commerce policy (`/v1/company/commerce-settings`, ADR 0070), its bank accounts and its GST
 * rates. Types and Zod come
 * from the generated contract. HTTP shape and parse only: no business logic, no state.
 *
 * Inside a company an operator reads through the scope header the BFF adds (the same call); Go refuses
 * the write there (`tenant_scope_read_only`).
 */
import { cursorQuery, fetchEveryPage, MAX_PAGE_SIZE, toPage } from '#lib/api/pagination.ts';
import { api, type CreatedId, type LoadTransport } from '#lib/api/bff-client.ts';
import { FileCreated } from '#lib/api/generated/contract/documents.ts';
import { seg } from '#lib/utils/path-segment.ts';
import {
	bankAccountSchema,
	companySettingsSchema,
	documentSettingsSchema,
	gstRateChangedSchema,
	listBankAccountsSchema,
	listGstRatesSchema,
	listScheduleClassesSchema,
	type BankAccount,
	type BankAccountBody,
	type CompanySettings,
	type DocumentSettings,
	type SaveDocumentSettings,
	type GstRateBody,
	type GstRateChanged,
	type GstRateList,
	type GstRatePatch,
	type ScheduleClassBody,
	type PatchCompanySettings
} from './schemas';

const PATH = '/v1/company/commerce-settings';

export function getCompanySettings(
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<CompanySettings> {
	return api.get(PATH, companySettingsSchema, { signal, via });
}

/**
 * Change the supplied settings, against the version the form was loaded at (409 `settings_version_conflict`
 * when it moved). Answers the policy after the change, or `null` for a 204 (Go sends the DTO).
 */
export function patchCompanySettings(body: PatchCompanySettings): Promise<CompanySettings | null> {
	return api.patchResource(PATH, body, companySettingsSchema);
}

// ── Bank accounts (`company_settings.read` or `orders.cheques.reconcile` to read; `company_settings.manage` to write) ──

const BANK_PATH = '/v1/company/bank-accounts';

/** Every account, newest first: a deposit slip can be paid into any of them. */
export function listBankAccounts(
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<BankAccount[]> {
	return fetchEveryPage(
		async (cursor) =>
			toPage(
				await api.get(BANK_PATH, listBankAccountsSchema, {
					query: cursorQuery({ cursor, page_size: MAX_PAGE_SIZE }),
					signal,
					via
				}),
				'items'
			),
		{ signal }
	);
}

export const addBankAccount = (body: BankAccountBody): Promise<BankAccount | CreatedId | null> =>
	api.createResource(BANK_PATH, body, bankAccountSchema);

/** Replaces the account's name, bank, branch, IFSC and number (the number is write-only, so it is typed again). */
export const updateBankAccount = (id: string, body: BankAccountBody): Promise<BankAccount | null> =>
	api.putResource(`${BANK_PATH}/${seg(id)}`, body, bankAccountSchema);

/** An account is never deleted: a deactivated one takes no new slip, and the slips already paid into it keep their label. */
export const setBankAccountActive = (id: string, active: boolean): Promise<BankAccount | null> =>
	api.postResource(
		`${BANK_PATH}/${seg(id)}/${active ? 'activations' : 'deactivations'}`,
		{},
		bankAccountSchema
	);

// ── GST rates (`company_settings.read`, `inventory.catalog.read` or `.manage` to read; `company_settings.tax.manage` to write) ──

const GST_PATH = '/v1/company/gst-rates';

/** The company's own list, in rate order, with the policy version it was read at; `active` keeps the active rates only. */
export function listGstRates(
	filter: { active?: boolean } = {},
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<GstRateList> {
	const query = filter.active ? { active: true } : undefined;
	return api.get(GST_PATH, listGstRatesSchema, { query, signal, via });
}

/** Adds a slab the company confirmed by name (`reason` required). Answers the rate and the version the policy moved to. */
export const addGstRate = (body: GstRateBody): Promise<GstRateChanged | CreatedId | null> =>
	api.createResource(GST_PATH, body, gstRateChangedSchema);

/** A rate is never deleted: products and documents refer to it, so it is deactivated (and reactivated) with a reason. */
export const setGstRateActive = (
	id: string,
	active: boolean,
	reason: string
): Promise<GstRateChanged | null> =>
	api.patchResource(
		`${GST_PATH}/${seg(id)}`,
		{ active, reason } satisfies GstRatePatch,
		gstRateChangedSchema
	);

// ── Drug schedule classes (`company_settings.read`, `inventory.catalog.read` or `.manage` to read; `company_settings.tax.manage` to write) ──

const SCHEDULE_PATH = '/v1/company/drug-schedule-classes';

/** Every class, active or not (without `status` Go answers the active ones); at most 30, so one page. */
export const listAllScheduleClasses = (signal?: AbortSignal, via?: LoadTransport) =>
	api.get(SCHEDULE_PATH, listScheduleClassesSchema, { query: { status: 'all' }, signal, via });

export const addScheduleClass = (body: ScheduleClassBody) =>
	api.postResource(SCHEDULE_PATH, body, listScheduleClassesSchema);

export const renameScheduleClass = (id: string, body: ScheduleClassBody) =>
	api.patchResource(`${SCHEDULE_PATH}/${seg(id)}`, body, listScheduleClassesSchema);

/** A class is never deleted: products carry it, so it is deactivated (and reactivated) with a reason. */
export const setScheduleClassActive = (id: string, active: boolean, reason: string) =>
	api.postResource(
		`${SCHEDULE_PATH}/${seg(id)}/${active ? 'reactivate' : 'deactivate'}`,
		{ reason },
		listScheduleClassesSchema
	);

// ── Document settings (`company_settings.read` to read, `company_settings.manage` to write) ──

const DOCUMENTS_PATH = '/v1/company/document-settings';

export function getDocumentSettings(
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<DocumentSettings> {
	return api.get(DOCUMENTS_PATH, documentSettingsSchema, { signal, via });
}

/** Replaces every field, against the version read (409 `document_settings_version_conflict`). */
export function saveDocumentSettings(body: SaveDocumentSettings): Promise<DocumentSettings | null> {
	return api.putResource(DOCUMENTS_PATH, body, documentSettingsSchema);
}

/** Stores a letterhead logo or a signature picture and answers its id; a document-settings save then names it. */
export async function uploadImage(
	purpose: 'letterhead_logo' | 'signature',
	file: File
): Promise<string> {
	const form = new FormData();
	form.set('purpose', purpose);
	form.set('file', file);
	return (await api.postForm('/v1/files', form, FileCreated)).id;
}
