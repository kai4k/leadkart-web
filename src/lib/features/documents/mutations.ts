import { ConflictError } from '#lib/api/api-errors.ts';
import { createResourceMutation } from '#lib/api/mutations.ts';
import * as api from './api';
import { shareLinksKey } from './queries';
import type { DocumentRef } from './types';

export function createShareLinkMutation(source: () => DocumentRef) {
	return createResourceMutation({
		fn: (days: number) => api.createShareLink(source(), days),
		invalidate: () => [shareLinksKey(source())]
	});
}

/** A link someone else revoked first is re-read; the refusal shows in the dialog that asked. */
export function revokeShareLinkMutation(source: () => DocumentRef) {
	return createResourceMutation({
		fn: (v: { linkId: string; reason: string }) =>
			api.revokeShareLink(source(), v.linkId, v.reason),
		invalidate: () => [shareLinksKey(source())],
		invalidateOnError: (_v, error) =>
			error instanceof ConflictError ? [shareLinksKey(source())] : [],
		successToast: 'Link revoked',
		inlineErrors: true
	});
}
