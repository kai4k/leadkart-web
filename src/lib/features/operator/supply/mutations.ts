/**
 * Supply writes. Every one answers the contact as GET would (or 204), so it is written into the contact's own key and
 * the queue is read again from the first page (a call moves a contact's callback, which a keyset walk cannot follow).
 */
import { createResourceMutation } from '#lib/api/mutations.ts';
import * as api from './api';
import { supplyKeys } from './queries';
import type {
	ApproveUploadBody,
	CatalogueDetail,
	EditListingBody,
	ReverifyBody,
	SetTierBody,
	SetDiscountRuleBody,
	SetEntitlementBody,
	ContactDetail,
	ContactFormBody,
	LogCallBody,
	RejectBody,
	VerifyBody
} from './schemas';

const contactWrite = <V>(
	id: () => string,
	fn: (vars: V) => Promise<ContactDetail | null>,
	/** a dialog says its own refusal; a confirm with no form does too */
	invalidateContact = false
) =>
	createResourceMutation({
		fn,
		writes: (_vars, answer) => (answer ? [[supplyKeys.contact(id()), answer]] : []),
		invalidate: () => [
			supplyKeys.contactsRoot(),
			...(invalidateContact ? [supplyKeys.contact(id())] : [])
		],
		invalidateOnError: () => [supplyKeys.contact(id()), supplyKeys.contactsRoot()],
		inlineErrors: true
	});

export const updateContactMutation = (id: () => string) =>
	contactWrite(id, (body: ContactFormBody) => api.updateContact(id(), body), true);

export const verifyContactMutation = (id: () => string) =>
	contactWrite(id, (body: VerifyBody) => api.verifyContact(id(), body), true);

export const rejectContactMutation = (id: () => string) =>
	contactWrite(id, (body: RejectBody) => api.rejectContact(id(), body), true);

export const setDoNotContactMutation = (id: () => string) =>
	contactWrite(id, (reason: string) => api.setDoNotContact(id(), reason), true);

export const liftDoNotContactMutation = (id: () => string) =>
	contactWrite(id, (reason: string) => api.liftDoNotContact(id(), reason), true);

/** A call changes the contact's state, its callback time and its history. */
export const logCallMutation = (id: () => string) =>
	createResourceMutation({
		fn: ({ commandId, ...body }: LogCallBody & { commandId: string }) =>
			api.logCall(id(), body, commandId),
		invalidate: () => [supplyKeys.contact(id()), supplyKeys.calls(id()), supplyKeys.contactsRoot()],
		inlineErrors: true
	});

export const createContactMutation = () =>
	createResourceMutation({
		fn: (body: ContactFormBody) => api.createContact(body),
		invalidate: () => [supplyKeys.contactsRoot()],
		inlineErrors: true
	});

export const approveUploadMutation = (id: () => string) =>
	createResourceMutation({
		fn: (body: ApproveUploadBody) => api.approveUpload(id(), body),
		writes: (_vars, answer) => (answer ? [[supplyKeys.upload(id()), answer]] : []),
		invalidate: () => [supplyKeys.uploadsRoot(), supplyKeys.contactsRoot()],
		invalidateOnError: () => [supplyKeys.upload(id()), supplyKeys.uploadsRoot()],
		inlineErrors: true
	});

const listingWrite = <V>(id: () => string, fn: (vars: V) => Promise<CatalogueDetail | null>) =>
	createResourceMutation({
		fn,
		writes: (_vars, answer) => (answer ? [[supplyKeys.listing(id()), answer]] : []),
		invalidate: () => [supplyKeys.catalogueRoot()],
		invalidateOnError: () => [supplyKeys.listing(id()), supplyKeys.catalogueRoot()],
		inlineErrors: true
	});

export const editListingMutation = (id: () => string) =>
	listingWrite(id, (body: EditListingBody) => api.editListing(id(), body));

export const unlistListingMutation = (id: () => string) =>
	listingWrite(id, (reason: string) => api.unlistListing(id(), reason));

export const relistListingMutation = (id: () => string) =>
	listingWrite(id, (reason: string) => api.relistListing(id(), reason));

/** Go moves `last_verified_at` by event, after the answer: the listing is read again. */
export const reverifyListingMutation = (id: () => string) =>
	createResourceMutation({
		fn: (body: ReverifyBody) => api.reverifyListing(id(), body),
		invalidate: () => [supplyKeys.listing(id()), supplyKeys.catalogueRoot()],
		inlineErrors: true
	});

export const setTierMutation = (code: () => string) =>
	createResourceMutation({
		fn: (body: SetTierBody) => api.setTier(code(), body),
		invalidate: () => [supplyKeys.tiers()],
		inlineErrors: true
	});

export const setDiscountRuleMutation = () =>
	createResourceMutation({
		fn: (body: SetDiscountRuleBody) => api.setDiscountRule(body),
		invalidate: () => [supplyKeys.discountRule()],
		inlineErrors: true
	});

export const setEntitlementMutation = (tenantId: () => string) =>
	createResourceMutation({
		fn: (body: SetEntitlementBody) => api.setEntitlement(tenantId(), body),
		writes: (_vars, answer) => (answer ? [[supplyKeys.entitlement(tenantId()), answer]] : []),
		invalidate: () => [supplyKeys.pilotsRoot(), supplyKeys.entitlement(tenantId())],
		inlineErrors: true
	});
