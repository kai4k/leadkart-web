/**
 * Supply writes. Every one answers the contact as GET would (or 204), so it is written into the contact's own key and
 * the queue is read again from the first page (a call moves a contact's callback, which a keyset walk cannot follow).
 */
import { createResourceMutation } from '#lib/api/mutations.ts';
import * as api from './api';
import { supplyKeys } from './queries';
import type {
	ApproveUploadBody,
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
	contactWrite(id, (body: object) => api.updateContact(id(), body), true);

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
		fn: (body: LogCallBody) => api.logCall(id(), body),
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
