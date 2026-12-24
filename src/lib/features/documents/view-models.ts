import type { z } from 'zod';
import type { ShareLinkDto } from '#lib/api/generated/contract/documents.ts';
import { formatDate } from '#lib/utils/format.ts';
import { seg } from '#lib/utils/path-segment.ts';
import type { DocumentRef } from './types';

/**
 * The address of a document's PDF on the BFF's `/open` route, for a link the browser follows itself. `scopeContext` is
 * the page's fingerprint: the route refuses a link from a page that no longer shows the company it was drawn for.
 * Print is Go's print variant; a download is the share variant as an attachment.
 */
export function documentHref(
	source: DocumentRef,
	opts: { variant: 'print' | 'share'; disposition?: 'attachment' },
	scopeContext: string
): string {
	const query = new URLSearchParams({ variant: opts.variant, ...source.period });
	if (opts.disposition) query.set('disposition', opts.disposition);
	query.set('ctx', scopeContext);
	return `/open/documents/${source.kind}/${seg(source.id)}?${query}`;
}

/** The address of a stored image (a logo, a signature) on the same route. */
export function fileContentHref(fileId: string, scopeContext: string): string {
	return `/open/files/${seg(fileId)}/content?${new URLSearchParams({ ctx: scopeContext })}`;
}

type ShareLinkState = 'active' | 'expired' | 'revoked';

export type ShareLinkView = {
	id: string;
	state: ShareLinkState;
	stateLabel: string;
	expiresLabel: string;
	createdBy: string;
	revokedNote?: string;
};

const STATE_LABEL: Record<ShareLinkState, string> = {
	active: 'Active',
	expired: 'Expired',
	revoked: 'Revoked'
};

export function shareLinkView(dto: z.output<typeof ShareLinkDto>, now: Date): ShareLinkView {
	const expired = new Date(dto.expires_at).getTime() <= now.getTime();
	const state: ShareLinkState = dto.revoked_at ? 'revoked' : expired ? 'expired' : 'active';
	const note = [dto.revoked_by_name, dto.revoke_reason].filter(Boolean).join(': ');
	return {
		id: dto.id,
		state,
		stateLabel: STATE_LABEL[state],
		expiresLabel: `${state === 'expired' ? 'Expired' : 'Expires'} ${formatDate(dto.expires_at)}`,
		createdBy: `Made by ${dto.created_by_name} on ${formatDate(dto.created_at)}`,
		revokedNote: dto.revoked_at && note ? `Revoked by ${note}` : undefined
	};
}

/** The message a shared document goes out with. */
export function shareMessage(input: {
	title: string;
	number: string;
	companyName?: string;
	url: string;
}): string {
	const from = input.companyName ? `${input.companyName}: ` : '';
	return `${from}${input.title} ${input.number}. Open: ${input.url}`;
}
