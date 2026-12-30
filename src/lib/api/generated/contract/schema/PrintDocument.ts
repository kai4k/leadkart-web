/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PrintDocument` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PrintCreditNote } from './PrintCreditNote';
import { PrintCustomerStatement } from './PrintCustomerStatement';
import { PrintDebitNote } from './PrintDebitNote';
import { PrintDepositSlip } from './PrintDepositSlip';
import { PrintInvoice } from './PrintInvoice';
import { PrintJobWorkChallan } from './PrintJobWorkChallan';
import { PrintPackingSlip } from './PrintPackingSlip';
import { PrintPurchaseOrder } from './PrintPurchaseOrder';
import { PrintReceipt } from './PrintReceipt';

export const PrintDocument = /*#__PURE__*/ z.union([
	PrintInvoice,
	PrintCreditNote,
	PrintReceipt,
	PrintPackingSlip,
	PrintPurchaseOrder,
	PrintDebitNote,
	PrintDepositSlip,
	PrintJobWorkChallan,
	PrintCustomerStatement
]);
