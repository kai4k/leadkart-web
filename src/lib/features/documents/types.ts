/** The documents Go prints, as its path names them (a test holds the list to Go's openapi enum). */
export const DOCUMENT_KINDS = [
	'purchase-order',
	'debit-note',
	'job-work-challan',
	'deposit-slip',
	'invoice',
	'credit-note',
	'receipt',
	'packing-slip'
] as const;

export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

/** One printable record. */
export type DocumentRef = { kind: DocumentKind; id: string };
