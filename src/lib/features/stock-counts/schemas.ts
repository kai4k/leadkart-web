import type { z } from 'zod';
import {
	CreatedStockCountResponse,
	ListStockCountsResponse,
	ReverseStockCountResponse,
	StockCountDto
} from '#lib/api/generated/contract/inventory.ts';

export const stockCountSchema = StockCountDto;
export type StockCount = z.output<typeof StockCountDto>;
export type StockCountLine = NonNullable<StockCount['lines']>[number];
export const listStockCountsSchema = ListStockCountsResponse;
export const createdStockCountSchema = CreatedStockCountResponse;
export const reverseStockCountSchema = ReverseStockCountResponse;
