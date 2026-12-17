/**
 * Credit feature barrel: what the orders, payments, purchase and imports features use to receive money and set credit
 * against bills. It imports none of them.
 */
export { recordReceiptMutation } from './queries';
export { RECEIPT_METHODS, type RecordReceiptBody } from './schemas';
