/** Goods a credit note takes back are not yet back in stock (Go answers `restock` only for a note that takes goods back). */
export const restockAwaited = (note: {
	restock?: { restocked_at?: string | undefined } | undefined;
}) => note.restock !== undefined && !note.restock.restocked_at;

/** A credit note being taken back whose returned goods have not yet left stock again. */
export const reversalAwaited = (note: {
	reversed?: boolean | undefined;
	restock?: { reversal_requested_at?: string | undefined } | undefined;
}) => Boolean(note.restock?.reversal_requested_at) && !note.reversed;

/** Stock is still to move for this note, either way: read it again. */
export const noteStockAwaited = (
	note: Parameters<typeof restockAwaited>[0] & Parameters<typeof reversalAwaited>[0]
) => restockAwaited(note) || reversalAwaited(note);
