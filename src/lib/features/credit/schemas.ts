/**
 * The credit feature's contract: Go's generated receipt and credit-application shapes, one place for the orders,
 * payments, purchase and imports features that serve them. A request body is Go's (paise); what a person types is the
 * form of the feature that asks.
 */
import type { z } from 'zod';
import { CreatedNumberResponse, RecordReceiptRequest } from '#lib/api/generated/contract/orders.ts';

/** `POST /orders/receipts`: money received from a customer. */
export type RecordReceiptBody = z.input<typeof RecordReceiptRequest>;
/** The ways a receipt is received by hand; a cheque is the register's (`cheque_payment_use_register`). */
export const RECEIPT_METHODS = RecordReceiptRequest.shape.method.options;

/** What a create answers with: the new record's id and its number (`RCT-0001`). */
export const createdNumberSchema = CreatedNumberResponse;
export type CreatedNumber = z.output<typeof createdNumberSchema>;
