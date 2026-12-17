/**
 * Gateway of the credit feature: money received from a customer and set against what they owe. Components never call
 * it: they go through `queries.ts`. Every answer is parsed against Go's generated contract.
 */
import { api } from '#lib/api/client.ts';
import { createdNumberSchema, type CreatedNumber, type RecordReceiptBody } from './schemas';

/**
 * Money received from a customer (`orders.payments.record`): 201 `{ id, number }`. With `order_id` it is the token of
 * an order waiting for one, saved whole and pending (the order takes it by event); `applications` set it against the
 * customer's invoices and opening bills as it is entered, what is not applied stays on their account.
 */
export const recordReceipt = (req: RecordReceiptBody): Promise<CreatedNumber> =>
	api.postJson('/v1/orders/receipts', req, createdNumberSchema);
