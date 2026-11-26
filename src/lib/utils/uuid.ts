const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** True when `value` is a canonical UUID: the one shape of a record id, used by the route matcher and the list filters. */
export function isUuid(value: string): boolean {
	return UUID.test(value);
}
