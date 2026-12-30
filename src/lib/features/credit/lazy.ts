/**
 * The credit pieces other features draw, as the loaders their `LazyComponent` is handed. They are not exports of the
 * barrel: a Svelte component in a barrel loads wherever the barrel is read (`feature-barrels-no-app.test.ts`), and
 * these are fetched only when a record that has credit is opened.
 */
import type { CreditSide } from './credit-sides';
import type {
	AdvanceRefund,
	ApplicationFilter,
	CreatedNumber,
	CreditSource,
	ImportCreditPreview
} from './schemas';

export const loadApplyCreditSheet = () => import('./components/ApplyCreditSheet.svelte');
export const loadCreditToApply = () => import('./components/CreditToApply.svelte');
export const loadCreditApplications = () => import('./components/CreditApplications.svelte');

/** What `ApplyCreditSheet` takes (the sheet's own `open` is the caller's dialog state). */
export interface ApplyCreditSheetProps {
	side: CreditSide;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	party: { id: string; name: string };
	source: CreditSource;
}

/** What `CreditApplications` takes. */
export interface CreditApplicationsProps {
	side: CreditSide;
	filter: ApplicationFilter;
	heading: string;
	emptyText?: string;
	/** the caller may record payments (`purchase.payments.record` / `orders.payments.record`) */
	canUndo: boolean;
}

/** What `CreditToApply` takes. */
export interface CreditToApplyProps {
	side: CreditSide;
	party: { id: string; name: string };
	/** a bill of this party is overdue while credit lies unapplied */
	overdue: boolean;
	/** the caller may record payments (apply is a write of that permission) */
	canApply: boolean;
}

export const loadReceiptRefunds = () => import('./components/ReceiptRefunds.svelte');

/** What `ReceiptRefunds` takes: the refunds a receipt's read carries. */
export interface ReceiptRefundsProps {
	refunds: readonly AdvanceRefund[];
	/** the caller may record payments (an undo is a write of that permission) */
	canUndo: boolean;
}

export const loadRecordRefundSheet = () => import('./components/RecordRefundSheet.svelte');

/** What `RecordRefundSheet` takes: money paid back from a receipt's account or from an overpaid invoice's order. */
export interface RecordRefundSheetProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	from: { kind: 'receipt' | 'order'; id: string };
	customerName: string;
	/** the most that can be paid back: the amount starts here */
	maxPaise: number;
}

export const loadRecordReceiptSheet = () => import('./components/RecordReceiptSheet.svelte');

/** What `RecordReceiptSheet` takes (the sales-rules plan builds on these names). */
export interface RecordReceiptSheetProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	/** the customer the money is from; without one the sheet asks */
	customer?: { lead_id: string; name: string };
	/** the order that takes this as its token: no bills, the receipt carries the order */
	earmarkOrderId?: string;
	prefill?: {
		amountPaise?: number;
		/** the bill the sheet was opened from: filled from the amount until a line is edited */
		target?: { kind: 'invoice' | 'opening'; id: string };
		/** the order a cheque is for */
		orderId?: string;
	};
	/** where a cheque hand-off opens the register: the address the person is on, when that is Payments */
	chequeAt?: string;
	onRecorded?: (made: CreatedNumber) => void;
}

export const loadImportCreditAction = () => import('./components/ImportCreditAction.svelte');

/** What `ImportCreditAction` takes: one side of one import. */
export interface ImportCreditActionProps {
	side: CreditSide;
	importId: string;
	/** name the party ("Customers" / "Suppliers") when both sides show beside each other */
	named?: boolean;
}

/** What `ImportCreditSheet` takes. */
export interface ImportCreditSheetProps {
	side: CreditSide;
	importId: string;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	/** the preview as read: the sheet applies exactly its fingerprint and reads it again when asked */
	preview: { data: ImportCreditPreview | undefined; refetch: () => unknown };
	/** a confirm is in flight: the owner stops reading the preview meanwhile */
	onBusy?: (busy: boolean) => void;
}
