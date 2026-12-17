const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** `crypto.randomUUID()`'s shape (and the edge's `{http.request.uuid}`): lower case, version 4, the RFC variant. */
const MINTED_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** True when `value` is a canonical UUID: the one shape of a record id, used by the route matcher and the list filters. */
export function isUuid(value: string): boolean {
	return UUID.test(value);
}

/** True when `value` is exactly what a v4 minter writes: the only request id the BFF takes from the edge. */
export function isMintedUuid(value: string): boolean {
	return MINTED_UUID.test(value);
}
