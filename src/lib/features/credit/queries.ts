/**
 * The credit feature's writes. A receipt changes what customers owe (Payments), the order it is the token of (Orders)
 * and the Home totals, so all three are re-read.
 */
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import * as api from './api';
import type { RecordReceiptBody } from './schemas';

export const recordReceiptMutation = () =>
	createResourceMutation({
		fn: (req: RecordReceiptBody) => api.recordReceipt(req),
		invalidate: () => [queryRoots.orders, queryRoots.payments, queryRoots.home],
		successToast: (_req, made) => `Receipt ${made.number} recorded`,
		inlineErrors: true
	});
