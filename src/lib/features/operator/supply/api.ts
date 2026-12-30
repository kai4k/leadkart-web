/** Gateway for the Supply console (`/v1/platform/*`, platform permissions; never a company scope). */
import { api, type LoadTransport } from '#lib/api/bff-client.ts';
import { NotFoundError } from '#lib/api/api-errors.ts';
import { cursorQuery, toPage, type CursorParams, type Page } from '#lib/api/pagination.ts';
import { commandHeader } from '#lib/api/command-header.ts';
import { seg } from '#lib/utils/path-segment.ts';
import {
	callListResponseSchema,
	catalogueDetailSchema,
	catalogueListResponseSchema,
	entitlementListSchema,
	entitlementSchema,
	type Entitlement,
	type PilotListParams,
	type SetEntitlementBody,
	tierSchema,
	discountRuleSchema,
	type DiscountRule,
	type SetDiscountRuleBody,
	type CatalogueDetail,
	type CatalogueLead,
	type CatalogueListParams,
	type EditListingBody,
	type ReverifyBody,
	type SetTierBody,
	contactDetailSchema,
	contactListResponseSchema,
	createdContactSchema,
	uploadListResponseSchema,
	uploadSchema,
	type ApproveUploadBody,
	type ContactFormBody,
	type ContactUpload,
	logCallResponseSchema,
	tierListSchema,
	type ContactCall,
	type ContactDetail,
	type ContactListParams,
	type ContactRow,
	type LogCallBody,
	type RejectBody,
	type Tier,
	type VerifyBody
} from './schemas';

const CONTACTS = '/v1/platform/unverified-contacts';
const contactPath = (id: string) => `${CONTACTS}/${seg(id)}`;
const ENTITLEMENTS = '/v1/platform/lead-entitlements';
const entitlementPath = (tenantId: string) => `${ENTITLEMENTS}/${seg(tenantId)}`;
const UPLOADS = '/v1/platform/contact-uploads';
const uploadPath = (id: string) => `${UPLOADS}/${seg(id)}`;

/** An empty page with `has_more` true is not the end: the list reads the next one. */
export async function listContacts(
	{ cursor, page_size, ...filters }: ContactListParams & CursorParams = {},
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<Page<ContactRow>> {
	return toPage(
		await api.get(CONTACTS, contactListResponseSchema, {
			query: { ...filters, ...cursorQuery({ cursor, page_size }) },
			signal,
			via
		}),
		'items'
	);
}

export function getContact(
	id: string,
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<ContactDetail> {
	return api.get(contactPath(id), contactDetailSchema, { signal, via });
}

/** The contact's verification calls, newest first. */
export async function listCalls(
	id: string,
	cursor: string | undefined,
	signal?: AbortSignal
): Promise<Page<ContactCall>> {
	return toPage(
		await api.get(`${contactPath(id)}/calls`, callListResponseSchema, {
			query: { sort: 'logged_at:desc', ...cursorQuery({ cursor }) },
			signal
		}),
		'items'
	);
}

const CATALOGUE = '/v1/platform/catalogue/leads';
const listingPath = (id: string) => `${CATALOGUE}/${seg(id)}`;

export async function listCatalogue(
	{ cursor, page_size, ...filters }: CatalogueListParams & CursorParams = {},
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<Page<CatalogueLead>> {
	return toPage(
		await api.get(CATALOGUE, catalogueListResponseSchema, {
			query: { ...filters, ...cursorQuery({ cursor, page_size }) },
			signal,
			via
		}),
		'items'
	);
}

export function getListing(
	id: string,
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<CatalogueDetail> {
	return api.get(listingPath(id), catalogueDetailSchema, { signal, via });
}

export function editListing(id: string, body: EditListingBody) {
	return api.patchResource(listingPath(id), body, catalogueDetailSchema);
}

export function unlistListing(id: string, reason: string) {
	return api.postResource(`${listingPath(id)}/unlist`, { reason }, catalogueDetailSchema);
}

export function relistListing(id: string, reason: string) {
	return api.postResource(`${listingPath(id)}/relist`, { reason }, catalogueDetailSchema);
}

export function reverifyListing(id: string, body: ReverifyBody) {
	return api.postResource(`${listingPath(id)}/reverifications`, body, catalogueDetailSchema);
}

export function setTier(code: string, body: SetTierBody) {
	return api.putResource(`/v1/platform/catalogue/tiers/${seg(code)}`, body, tierSchema);
}

export function setDiscountRule(body: SetDiscountRuleBody) {
	return api.putResource('/v1/platform/catalogue/discount-rules', body, discountRuleSchema);
}

export function getDiscountRule(signal?: AbortSignal): Promise<DiscountRule> {
	return api.get('/v1/platform/catalogue/discount-rules', discountRuleSchema, { signal });
}

export function listTiers(signal?: AbortSignal, via?: LoadTransport): Promise<Tier[]> {
	return api.get('/v1/platform/catalogue/tiers', tierListSchema, { signal, via });
}

/** The whole form, not a patch of it: Go replaces the contact's fields. */
export function updateContact(id: string, body: ContactFormBody): Promise<ContactDetail | null> {
	return api.patchResource(contactPath(id), body, contactDetailSchema);
}

/** Go replays its stored answer to a repeated command id, so a retry after a lost one logs the call once. */
export function logCall(id: string, body: LogCallBody, commandId: string) {
	return api.postResource(`${contactPath(id)}/calls`, body, logCallResponseSchema, {
		headers: commandHeader(commandId)
	});
}

export function verifyContact(id: string, body: VerifyBody): Promise<ContactDetail | null> {
	return api.postResource(`${contactPath(id)}/verify`, body, contactDetailSchema);
}

export function rejectContact(id: string, body: RejectBody): Promise<ContactDetail | null> {
	return api.postResource(`${contactPath(id)}/reject`, body, contactDetailSchema);
}

export function setDoNotContact(id: string, reason: string): Promise<ContactDetail | null> {
	return api.postResource(`${contactPath(id)}/do-not-contact`, { reason }, contactDetailSchema);
}

export function liftDoNotContact(id: string, reason: string): Promise<ContactDetail | null> {
	return api.postResource(
		`${contactPath(id)}/do-not-contact/lift`,
		{ reason },
		contactDetailSchema
	);
}

/** 201 with the contact as GET would answer it (or its id alone) and any warning. */
export function createContact(body: ContactFormBody) {
	return api.createResource(CONTACTS, body, createdContactSchema);
}

export async function listUploads(
	{ cursor, sort }: CursorParams & { sort?: string } = {},
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<Page<ContactUpload>> {
	return toPage(
		await api.get(UPLOADS, uploadListResponseSchema, {
			query: { sort, ...cursorQuery({ cursor }) },
			signal,
			via
		}),
		'items'
	);
}

export function getUpload(
	id: string,
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<ContactUpload> {
	return api.get(uploadPath(id), uploadSchema, { signal, via });
}

/** Verifies every contact of the upload still waiting; Go does it one contact at a time, after it answers. */
export function approveUpload(id: string, body: ApproveUploadBody): Promise<ContactUpload | null> {
	return api.postResource(`${uploadPath(id)}/approvals`, body, uploadSchema);
}

export async function listEntitlements(
	{ sort, q, mode, ended, cursor }: PilotListParams & CursorParams = {},
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<Page<Entitlement>> {
	return toPage(
		await api.get(ENTITLEMENTS, entitlementListSchema, {
			query: { sort, q, mode, ended, ...cursorQuery({ cursor }) },
			signal,
			via
		}),
		'items'
	);
}

/** A company that has no marketplace account yet reads as `null`: the first write creates it. */
export async function getEntitlement(
	tenantId: string,
	signal?: AbortSignal
): Promise<Entitlement | null> {
	try {
		return await api.get(entitlementPath(tenantId), entitlementSchema, { signal });
	} catch (error) {
		if (error instanceof NotFoundError && error.code === 'tenant_not_found') return null;
		throw error;
	}
}

/** Sent inside the company's scope only: the BFF adds the company and the operator's reason. */
export function setEntitlement(tenantId: string, body: SetEntitlementBody) {
	return api.putResource(entitlementPath(tenantId), body, entitlementSchema);
}
