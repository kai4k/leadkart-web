/**
 * Stock fixtures as Go answers them (generated `ProductDto`, `BatchDto`, `MovementDto`, through `fakeProduct` /
 * `fakeBatch` / `fakeMovement`): the Paracip 500 record the Stock specs were written against (`tests/support/stock-pins`)
 * with this suite's ids, every other field Go requires filled from the contract. Shared by the e2e and a11y specs.
 */
import {
	fake,
	fakeBatch,
	fakeGstRate,
	fakeMovement,
	fakeProduct,
	type Overrides
} from '../../support/fake/index.ts';
import { OPENING_STOCK, PARACIP_500, PCM_2211 } from '../../support/stock-pins.ts';
import {
	CompanyScheduleClassDto,
	CompanyScheduleClassesDto,
	ListCompanyGstRatesResponse,
	type BatchDto,
	type MovementDto,
	type ProductDto
} from '../../../src/lib/api/generated/openapi-zod.ts';
import { TEST_TENANT_ID } from './fake-jwt';
import type { MockFixture } from './mock';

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

/** The company's catalogue policies a medicine's form reads (GST rates, drug schedules, categories). */
const GST = fake(
	ListCompanyGstRatesResponse,
	{
		policy_version: 3,
		items: [fakeGstRate({ id: GST_12_ID, rate_bps: 1800, label: '18%', active: true })]
	},
	{ seed: 'gst-policy' }
);
const SCHEDULES = fake(
	CompanyScheduleClassesDto,
	{
		policy_version: 3,
		mode: 'optional',
		items: [fake(CompanyScheduleClassDto, { id: SCHEDULE_H_ID, label: 'Schedule H', active: true })]
	},
	{ seed: 'schedule-policy' }
);
const CATEGORIES = {
	items: [{ category: 'Analgesic' }, { category: 'Antibiotic' }],
	has_more: false
};

export const CATALOG_LOOKUPS: MockFixture[] = [
	{ method: 'GET', path: '/api/v1/company/gst-rates', status: 200, body: GST },
	{ method: 'GET', path: '/api/v1/company/drug-schedule-classes', status: 200, body: SCHEDULES },
	{ method: 'GET', path: '/api/v1/inventory/product-categories', status: 200, body: CATEGORIES }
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

export const EMPTY_STOCK_PAGE = { items: [], has_more: false, sort: 'created:desc' };

/** A products page as Go answers it: the rows and the sort it used. */
export const stockPage = (...items: unknown[]) => ({ ...EMPTY_STOCK_PAGE, items });
