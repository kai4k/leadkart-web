import type { z } from 'zod';
import { ListStockChangesResponse, StockChangeDto } from '#lib/api/generated/contract/inventory.ts';

export const stockChangeSchema = StockChangeDto;
export type StockChange = z.output<typeof StockChangeDto>;
export const listStockChangesSchema = ListStockChangesResponse;
export type StockChangeBox = 'mine' | 'to_decide';
