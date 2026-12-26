import { describe, expect, it } from 'vitest';
import { forwardedCommandId } from '#lib/server/command-id.ts';

const UUID = '3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b';

describe('forwardedCommandId', () => {
	it.each([
		['POST', UUID, UUID],
		['PUT', UUID, UUID],
		['PATCH', UUID, UUID],
		['DELETE', UUID, UUID],
		['POST', UUID.toUpperCase(), UUID.toUpperCase()],
		['GET', UUID, null],
		['HEAD', UUID, null],
		['POST', 'attacker', null],
		['POST', `${UUID},${UUID}`, null],
		['POST', '', null]
	])('%s with %j: %j', (method, value, expected) => {
		expect(forwardedCommandId(method, new Headers({ 'x-command-id': value }))).toBe(expected);
	});

	it('no header is no id', () => {
		expect(forwardedCommandId('POST', new Headers())).toBeNull();
	});
});
