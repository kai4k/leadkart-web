/** What an invoice holds beyond its bill (Go's `outstanding_paise` below nothing): a credit of the customer's, never a debt. */
export const invoiceCredit = (receivable: { outstanding_paise: number } | undefined): number =>
	receivable ? Math.max(0, -receivable.outstanding_paise) : 0;
