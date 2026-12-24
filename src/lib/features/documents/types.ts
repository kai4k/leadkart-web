/** The documents Go prints, as its path names them (a test holds the list to Go's openapi enum). */
export const DOCUMENT_KINDS = [
	'purchase-order',
	'debit-note',
	'job-work-challan',
	'deposit-slip',
	'invoice',
	'credit-note',
	'receipt',
	'packing-slip',
	'customer-statement'
] as const;

export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

/** One printable record. `period` is for a document drawn over a range of days (a customer's statement). */
export type DocumentRef = {
	kind: DocumentKind;
	id: string;
	period?: { from: string; to: string };
};
