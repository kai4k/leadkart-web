/**
 * Stock fixtures as Go answers them (generated `ProductDto`, `BatchDto`, `MovementDto`, through `fakeProduct` /
 * `fakeBatch` / `fakeMovement`): the Paracip 500 record the Stock specs were written against (`tests/support/stock-pins`)
 * with this suite's ids, every other field Go requires filled from the contract. Shared by the e2e and a11y specs.
 */
import { fakeBatch, fakeMovement, fakeProduct, type Overrides } from '../../support/fake/index.ts';
import { OPENING_STOCK, PARACIP_500, PCM_2211 } from '../../support/stock-pins.ts';
import type {
	BatchDto,
	MovementDto,
	ProductDto
} from '../../../src/lib/api/generated/openapi-zod.ts';
import { TEST_TENANT_ID } from './fake-jwt';

export const stockId = (n: number) =>
	`00000000-0000-4000-8000-0000000007${String(n).padStart(2, '0')}`;

export const GST_12_ID = stockId(90);
export const SCHEDULE_H_ID = stockId(91);
export const ACTOR_ID = stockId(80);

export const STOCK_READ = ['inventory.catalog.read', 'inventory.stock.read'];
export const STOCK_MANAGE = [
	...STOCK_READ,
	'inventory.catalog.manage',
	'inventory.stock.manage',
	'identity.users.view'
];

const ONLY_NAMED = { include: [] };

export function stockProduct(n: number, over: Overrides<typeof ProductDto> = {}) {
	return fakeProduct(
		{
			...PARACIP_500,
			id: stockId(n),
			tenant_id: TEST_TENANT_ID,
			sku: `PCM-${500 + n}`,
			gst_rate_id: GST_12_ID,
			...over
		},
		ONLY_NAMED
	);
}

export function stockBatch(n: number, productN: number, over: Overrides<typeof BatchDto> = {}) {
	return fakeBatch(
		{
			...PCM_2211,
			id: stockId(n),
			product_id: stockId(productN),
			tenant_id: TEST_TENANT_ID,
			...over
		},
		ONLY_NAMED
	);
}

export function stockMovement(
	n: number,
	batchN: number,
	productN: number,
	over: Overrides<typeof MovementDto> = {}
) {
	return fakeMovement(
		{
			...OPENING_STOCK,
			id: stockId(n),
			batch_id: stockId(batchN),
			product_id: stockId(productN),
			tenant_id: TEST_TENANT_ID,
			actor_membership_id: ACTOR_ID,
			...over
		},
		ONLY_NAMED
	);
}

export const EMPTY_STOCK_PAGE = { items: [], has_more: false };
