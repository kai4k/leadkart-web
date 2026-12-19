/** Gateway for the Supply console (`/v1/platform/*`, platform permissions; never a company scope). */
import { api, type LoadTransport } from '#lib/api/client.ts';
import { cursorQuery, toPage, type CursorParams, type Page } from '#lib/api/pagination.ts';
import { seg } from '#lib/utils/path-segment.ts';
import {
	callListResponseSchema,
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

export function listTiers(signal?: AbortSignal): Promise<Tier[]> {
	return api.get('/v1/platform/catalogue/tiers', tierListSchema, { signal });
}

/** The whole form, not a patch of it: Go replaces the contact's fields. */
export function updateContact(id: string, body: object): Promise<ContactDetail | null> {
	return api.patchResource(contactPath(id), body, contactDetailSchema);
}

export function logCall(id: string, body: LogCallBody) {
	return api.postResource(`${contactPath(id)}/calls`, body, logCallResponseSchema);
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
