/** Gateway of a document's share links. The document itself is its print page, never a call from here. */
import { api } from '#lib/api/bff-client.ts';
import {
	CreatedShareLinkDto,
	ShareLinkDto,
	ShareLinkListDto
} from '#lib/api/generated/contract/documents.ts';
import { seg } from '#lib/utils/path-segment.ts';
import type { DocumentRef } from './types';

const base = (source: DocumentRef) =>
	`/v1/documents/${seg(source.kind)}/${seg(source.id)}/share-links` as const;

/** Go answers the token once. A replayed create answers `{id}` alone (`createResource` reads both). */
export const createShareLink = (source: DocumentRef, expiresInDays: number) =>
	api.createResource(
		base(source),
		{ expires_in_days: expiresInDays, ...source.period },
		CreatedShareLinkDto
	);

export const listShareLinks = (source: DocumentRef, signal?: AbortSignal) =>
	api.get(base(source), ShareLinkListDto, { signal });

export const revokeShareLink = (source: DocumentRef, linkId: string, reason: string) =>
	api.postResource(`${base(source)}/${seg(linkId)}/revocations`, { reason }, ShareLinkDto);
