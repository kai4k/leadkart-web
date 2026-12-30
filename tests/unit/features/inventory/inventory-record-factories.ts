/**
 * Realistic Indian pharma PCD stock, built on the generated contract (`fakeProduct` / `fakeBatch` / `fakeMovement`):
 * a product of a company, its batches, and the ledger lines of a batch. The descriptive fields are the pinned
 * Paracip 500 record the e2e builders share (`tests/support/stock-pins.ts`); every field Go adds is generated.
 */
import type { z } from 'zod';
import type { BatchDto, MovementDto, ProductDto } from '#lib/api/generated/index.ts';
import {
	fakeBatch,
	fakeMovement,
	fakeProduct,
	type Overrides
} from '../../../support/fake/vitest.ts';
import { OPENING_STOCK, PARACIP_500, PCM_2211 } from '../../../support/stock-pins.ts';

export const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

export const TENANT = U(900);
export const GST_12 = U(300);

const ONLY_NAMED = { include: [] };

export function product(over: Overrides<typeof ProductDto> = {}): z.input<typeof ProductDto> {
	return fakeProduct(
		{ ...PARACIP_500, id: U(1), tenant_id: TENANT, gst_rate_id: GST_12, ...over },
		ONLY_NAMED
	);
}

export function batch(over: Overrides<typeof BatchDto> = {}): z.input<typeof BatchDto> {
	return fakeBatch(
		{ ...PCM_2211, id: U(50), product_id: U(1), tenant_id: TENANT, ...over },
		ONLY_NAMED
	);
}

export function movement(over: Overrides<typeof MovementDto> = {}): z.input<typeof MovementDto> {
	return fakeMovement(
		{
			...OPENING_STOCK,
			id: U(70),
			batch_id: U(50),
			product_id: U(1),
			tenant_id: TENANT,
			actor_membership_id: U(5),
			...over
		},
		ONLY_NAMED
	);
}
