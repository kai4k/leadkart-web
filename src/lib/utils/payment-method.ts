/**
 * How a payment is made, as a person reads it: one vocabulary for the money a customer pays (Orders) and the money paid
 * to a supplier (Purchase). Each document says which methods it takes; the label is the same everywhere.
 */
const LABEL: Readonly<Record<string, string>> = {
	upi: 'UPI',
	neft: 'NEFT',
	rtgs: 'RTGS',
	imps: 'IMPS',
	cheque: 'Cheque',
	cash: 'Cash',
	card_offline: 'Card (machine)',
	order_transfer: 'Kept from a cancelled order'
};

export const paymentMethodLabel = (method: string): string => LABEL[method] ?? method;

/** A method picker's options, in the order given. */
export const paymentMethodOptions = (
	methods: readonly string[]
): { value: string; label: string }[] =>
	methods.map((value) => ({ value, label: paymentMethodLabel(value) }));
