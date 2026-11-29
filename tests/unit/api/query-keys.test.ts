import { describe, expect, it } from 'vitest';
import { queryRoots, sharedKeys } from '#lib/api/query-keys.ts';

describe('queryRoots', () => {
	it('names the root prefix of each resource', () => {
		expect(queryRoots).toMatchObject({
			users: ['users'],
			roles: ['roles'],
			tenants: ['tenants'],
			permissionRequests: ['permission-requests'],
			mySessions: ['me', 'sessions']
		});
	});
});

describe('sharedKeys', () => {
	it('names the slices of another feature’s cache a write outside it changes, under the owner’s root', () => {
		expect(sharedKeys.orderLists()).toEqual(['orders', 'order-list']);
		expect(sharedKeys.orders()).toEqual(['orders', 'order']);
		expect(sharedKeys.order('o1')).toEqual(['orders', 'order', 'o1']);
		expect(sharedKeys.productLists()).toEqual(['inventory', 'list']);
		expect(sharedKeys.products()).toEqual(['inventory', 'product']);
		expect(sharedKeys.batchLedgers()).toEqual(['inventory', 'batch-ledger']);
	});
});
