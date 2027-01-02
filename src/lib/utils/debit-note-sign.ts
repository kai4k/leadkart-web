/** Go signs a debit note's figures negative (it takes a credit away); it is printed as what is owed again. */
export const noteSign = (note: { kind: 'credit_note' | 'cancellation_note' | 'debit_note' }) =>
	note.kind === 'debit_note' ? -1 : 1;
