import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
	documentHref,
	fileContentHref,
	shareLinkView,
	shareMessage
} from '#lib/features/documents/view-models.ts';
import { ShareLinkDto } from '#lib/api/generated/openapi-zod.ts';
import { exact, fake } from '../../../support/fake/vitest.ts';
import { DOCUMENT_KINDS } from '#lib/features/documents/types.ts';

const client = vi.hoisted(() => ({
	createResource: vi.fn(),
	postResource: vi.fn(),
	get: vi.fn()
}));
vi.mock('#lib/api/client.ts', () => ({ api: client }));

const id = '11111111-2222-4333-8444-555555555555';
const source = { kind: 'purchase-order', id } as const;

describe('document addresses', () => {
	it('prints the print variant and carries the page context', () => {
		expect(documentHref(source, { variant: 'print' }, 'abc')).toBe(
			`/open/documents/purchase-order/${id}?variant=print&ctx=abc`
		);
	});

	it('downloads the share variant as an attachment', () => {
		expect(documentHref(source, { variant: 'share', disposition: 'attachment' }, 'abc')).toBe(
			`/open/documents/purchase-order/${id}?variant=share&disposition=attachment&ctx=abc`
		);
	});

	it('addresses a stored image', () => {
		expect(fileContentHref(id, 'abc')).toBe(`/open/files/${id}/content?ctx=abc`);
	});

	it('writes the message of a shared document', () => {
		expect(
			shareMessage({
				title: 'Purchase order',
				number: 'PO-1',
				companyName: 'Acme',
				url: 'https://x.test/d/t'
			})
		).toBe('Acme: Purchase order PO-1. Open: https://x.test/d/t');
	});
});

describe('shareLinkView', () => {
	const now = new Date('2026-12-20T10:00:00Z');
	const link = fake(
		ShareLinkDto,
		exact({
			id,
			variant: 'share' as const,
			expires_at: '2026-12-27T10:00:00Z',
			created_at: '2026-12-20T09:00:00Z',
			created_by_name: 'Asha Verma'
		})
	);

	it.each([
		['active', {}],
		['expired', { expires_at: '2026-12-19T10:00:00Z' }],
		['revoked', { revoked_at: '2026-12-20T09:30:00Z' }]
	])('reads a link as %s', (state, change) => {
		expect(shareLinkView({ ...link, ...change }, now).state).toBe(state);
	});

	it('names who revoked it and why', () => {
		const view = shareLinkView(
			{
				...link,
				revoked_at: '2026-12-20T09:30:00Z',
				revoked_by_name: 'Ravi',
				revoke_reason: 'Sent to the wrong number'
			},
			now
		);
		expect(view.revokedNote).toBe('Revoked by Ravi: Sent to the wrong number');
	});
});

describe('share link gateway', () => {
	beforeEach(() => vi.clearAllMocks());

	it('creates with the days, and passes on a replayed id-only answer', async () => {
		const { createShareLink } = await import('#lib/features/documents/api.ts');
		client.createResource.mockResolvedValue({ id });
		await expect(createShareLink(source, 7)).resolves.toEqual({ id });
		expect(client.createResource).toHaveBeenCalledWith(
			`/v1/documents/purchase-order/${id}/share-links`,
			{ expires_in_days: 7 },
			expect.anything()
		);
	});

	it('revokes with a reason', async () => {
		const { revokeShareLink } = await import('#lib/features/documents/api.ts');
		await revokeShareLink(source, id, 'wrong number');
		expect(client.postResource).toHaveBeenCalledWith(
			`/v1/documents/purchase-order/${id}/share-links/${id}/revocations`,
			{ reason: 'wrong number' },
			expect.anything()
		);
	});
});

describe('document kinds', () => {
	it('are exactly the ones Go prints', () => {
		const spec = readFileSync('src/lib/api/generated/openapi.yaml', 'utf8');
		const names = /name: kindId, [^\n]*enum: \[([^\]]+)\]/.exec(spec)![1].split(', ');
		expect([...DOCUMENT_KINDS]).toEqual(names);
	});
});
