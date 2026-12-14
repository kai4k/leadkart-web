import { describe, expect, it } from 'vitest';
import { P } from '#lib/features/auth/permissions.ts';
import { INBOX_KINDS, KIND_APP } from '#lib/features/imports/inbox/paths.ts';
import { KIND_PERMISSION, readableKinds } from '#lib/features/imports/inbox/permissions.ts';
import { ImportRowKind } from '#lib/api/generated/contract/imports.ts';

describe('inbox paths cover every per-row kind', () => {
	it('each kind has exactly one app, one permission and a place in that app', () => {
		for (const kind of ImportRowKind.options) {
			expect(KIND_APP[kind], kind).toBeDefined();
			expect(INBOX_KINDS[KIND_APP[kind]]).toContain(kind);
			expect(KIND_PERMISSION[kind], kind).toBeTruthy();
		}
		expect(Object.keys(KIND_APP).sort()).toEqual([...ImportRowKind.options].sort());
	});
});

describe('readableKinds', () => {
	const held =
		(...grants: string[]) =>
		(permission: string) =>
			grants.includes(permission);

	it("lists only the kinds the caller's import permissions read", () => {
		expect(readableKinds('payments', held(P.ordersCustomersImport))).toEqual([
			'customer_accounts',
			'opening_receivables'
		]);
		expect(readableKinds('payments', held(P.crmCustomersImport))).toEqual(['customers']);
		expect(readableKinds('payments', held(P.crmCustomersImport, P.ordersCustomersImport))).toEqual(
			INBOX_KINDS.payments
		);
		expect(readableKinds('purchase', held(P.ordersCustomersImport))).toEqual([]);
	});
});
