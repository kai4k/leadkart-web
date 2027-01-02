/** Goods a credit note takes back are not yet back in stock (Go answers `restock` only for a note that takes goods back). */
export const restockAwaited = (note: {
	restock?: { restocked_at?: string | undefined } | undefined;
}) => note.restock !== undefined && !note.restock.restocked_at;
