/**
 * TanStack Query hooks for the company commerce policy, its bank accounts and its GST rates. A policy save answers
 * the policy as GET returns it (ADR 0074): the answer is written into the cache, nothing is re-read. A refused save
 * because the version moved (409) re-reads the policy, so the form shows what the other admin saved over the
 * person's edits.
 */
import { createQuery } from '@tanstack/svelte-query';
import type { LoadTransport } from '#lib/api/bff-client.ts';
import { ConflictError } from '#lib/api/api-errors.ts';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import * as api from './api';
import type { BankAccountBody, GstRateBody, GstRateList, ScheduleClassBody } from './schemas';
import { gstRatesStaleMs } from './view-models-gst-rates';

const companySettingsKey = [...queryRoots.companySettings, 'policy'] as const;

/** The policy read: its key and its read (the query, and the first screen a load reads). */
export const companySettingsRead = (via?: LoadTransport) => ({
	queryKey: companySettingsKey,
	queryFn: ({ signal }: { signal: AbortSignal }) => api.getCompanySettings(signal, via)
});

export function companySettingsQuery() {
	return createQuery(() => companySettingsRead());
}

const bankAccountsKey = [...queryRoots.companySettings, 'bank-accounts'] as const;

/** The company's bank accounts; `enabled` holds it back from a caller who may not read them (Go: 403). */
export function bankAccountsQuery(enabled: () => boolean = () => true) {
	return createQuery(() => ({ ...bankAccountsRead(), enabled: enabled() }));
}

/** The bank accounts read: its key and its read (the query, and the first screen a load reads). */
export const bankAccountsRead = (via?: LoadTransport) => ({
	queryKey: bankAccountsKey,
	queryFn: ({ signal }: { signal: AbortSignal }) => api.listBankAccounts(signal, via)
});

export function addBankAccountMutation() {
	return createResourceMutation({
		fn: (v: { body: BankAccountBody }) => api.addBankAccount(v.body),
		invalidate: () => [bankAccountsKey],
		successToast: 'Bank account added',
		inlineErrors: true
	});
}

export function updateBankAccountMutation() {
	return createResourceMutation({
		fn: (v: { id: string; body: BankAccountBody }) => api.updateBankAccount(v.id, v.body),
		invalidate: () => [bankAccountsKey],
		successToast: 'Bank account saved',
		inlineErrors: true
	});
}

export function setBankAccountActiveMutation() {
	return createResourceMutation({
		fn: (v: { id: string; active: boolean }) => api.setBankAccountActive(v.id, v.active),
		invalidate: () => [bankAccountsKey],
		successToast: (v) => (v.active ? 'Bank account reactivated' : 'Bank account deactivated')
	});
}

export function saveCompanySettingsMutation() {
	return createResourceMutation({
		fn: api.patchCompanySettings,
		writes: (_vars, settings) => [[companySettingsKey, settings]],
		invalidate: () => [],
		invalidateOnError: (_vars, error) =>
			error instanceof ConflictError ? [companySettingsKey] : [],
		successToast: 'Settings saved',
		inlineErrors: true
	});
}

const gstRatesKey = [...queryRoots.companySettings, 'gst-rates'] as const;
/** The active rates: what a product's rate is picked from, and what an import's Review checks; changed in settings. */
const ACTIVE_GST_STALE_MS = 10 * 60 * 1000;
/** Every rate (the settings section): the client's default keep time. */
const GST_STALE_MS = 30_000;

/** Every GST rate, active or not (the settings section): its key and its read (the query, and the first screen). */
export const gstRatesRead = (via?: LoadTransport) => ({
	queryKey: [...gstRatesKey, 'all'] as const,
	queryFn: ({ signal }: { signal: AbortSignal }) => api.listGstRates({}, signal, via)
});

/** The reader's own keep time; a version-0 answer (the seed on its way) is read again on the next look (`gstRatesStaleMs`). */
const keepUnlessSeeding =
	(keepMs: number) =>
	({ state }: { state: { data?: GstRateList } }) =>
		gstRatesStaleMs(state.data, keepMs);

export function gstRatesQuery() {
	return createQuery(() => ({ ...gstRatesRead(), staleTime: keepUnlessSeeding(GST_STALE_MS) }));
}

/** The active rates (`?active=true`); `enabled` holds the read back until the form or the Review that needs it is open. */
export function activeGstRatesQuery(enabled: () => boolean = () => true) {
	return createQuery(() => ({
		queryKey: [...gstRatesKey, 'active'] as const,
		queryFn: ({ signal }: { signal: AbortSignal }) => api.listGstRates({ active: true }, signal),
		staleTime: keepUnlessSeeding(ACTIVE_GST_STALE_MS),
		enabled: enabled()
	}));
}

/**
 * A rate write moves the policy version: both lists of rates (every rate, the active ones a product picks from) and the
 * business rules (their version, which a save sends back) are read again.
 */
const gstRateWritten = () => [gstRatesKey, companySettingsKey];

export function addGstRateMutation() {
	return createResourceMutation({
		fn: (v: { body: GstRateBody }) => api.addGstRate(v.body),
		invalidate: gstRateWritten,
		successToast: 'GST rate added',
		inlineErrors: true
	});
}

export function setGstRateActiveMutation() {
	return createResourceMutation({
		fn: (v: { id: string; active: boolean; reason: string }) =>
			api.setGstRateActive(v.id, v.active, v.reason),
		invalidate: gstRateWritten,
		successToast: (v) => (v.active ? 'GST rate reactivated' : 'GST rate deactivated'),
		inlineErrors: true
	});
}

const scheduleClassesKey = [...queryRoots.companySettings, 'schedule-classes'] as const;

export const scheduleClassesRead = (via?: LoadTransport) => ({
	queryKey: scheduleClassesKey,
	queryFn: ({ signal }: { signal: AbortSignal }) => api.listAllScheduleClasses(signal, via)
});

export function allScheduleClassesQuery() {
	return createQuery(() => scheduleClassesRead());
}

/** A class write moves the policy version, and inventory shows the classes (the product form, the labels on products). */
const scheduleClassWritten = () => [scheduleClassesKey, companySettingsKey, queryRoots.inventory];

export function addScheduleClassMutation() {
	return createResourceMutation({
		fn: (v: { body: ScheduleClassBody }) => api.addScheduleClass(v.body),
		invalidate: scheduleClassWritten,
		successToast: 'Drug schedule added',
		inlineErrors: true
	});
}

export function renameScheduleClassMutation() {
	return createResourceMutation({
		fn: (v: { id: string; body: ScheduleClassBody }) => api.renameScheduleClass(v.id, v.body),
		invalidate: scheduleClassWritten,
		successToast: 'Drug schedule renamed',
		inlineErrors: true
	});
}

export function setScheduleClassActiveMutation() {
	return createResourceMutation({
		fn: (v: { id: string; active: boolean; reason: string }) =>
			api.setScheduleClassActive(v.id, v.active, v.reason),
		invalidate: scheduleClassWritten,
		successToast: (v) => (v.active ? 'Drug schedule reactivated' : 'Drug schedule deactivated'),
		inlineErrors: true
	});
}

const documentSettingsKey = [...queryRoots.companySettings, 'documents'] as const;

/** The document settings read: its key and its read (the query, and the first screen a load reads). */
export const documentSettingsRead = (via?: LoadTransport) => ({
	queryKey: documentSettingsKey,
	queryFn: ({ signal }: { signal: AbortSignal }) => api.getDocumentSettings(signal, via)
});

export function documentSettingsQuery() {
	return createQuery(() => documentSettingsRead());
}

export function saveDocumentSettingsMutation() {
	return createResourceMutation({
		fn: api.saveDocumentSettings,
		writes: (_vars, settings) => [[documentSettingsKey, settings]],
		invalidate: () => [],
		invalidateOnError: (_vars, error) =>
			error instanceof ConflictError ? [documentSettingsKey] : [],
		successToast: 'Document settings saved',
		inlineErrors: true
	});
}

export function uploadImageMutation() {
	return createResourceMutation({
		fn: (v: { purpose: 'letterhead_logo' | 'signature'; file: File }) =>
			api.uploadImage(v.purpose, v.file),
		// nothing shows an upload until the settings that name it are saved
		invalidate: () => [],
		inlineErrors: true
	});
}
