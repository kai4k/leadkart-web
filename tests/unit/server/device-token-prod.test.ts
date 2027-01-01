/** The production spelling of the known-browser cookies (`__Host-` names, Secure): the rest of the suite runs dev. */
import { describe, expect, it, vi } from 'vitest';

vi.mock('#lib/server/config.ts', () => ({
	isProd: () => true,
	config: { SCOPE_COOKIE_SECRET: 'prod-test-secret-0123456789abcdef0123456789' }
}));

import { deviceCookieName, setDeviceRef, setDeviceToken } from '#lib/server/device.ts';
import { cookiesFrom } from '../../support/server-event-fakes.ts';

const H = '0123456789abcdef';
const TOKEN = `v1.${'A'.repeat(22)}.1766000000.${'B'.repeat(43)}`;
type SetCall = [string, string, Record<string, unknown>];
const jar = () => cookiesFrom({ set: vi.fn(), delete: vi.fn(), get: vi.fn() });

describe('production cookies', () => {
	it('the device cookie is __Host-lk_device_<h>: Secure, httpOnly, Lax, Path=/, 180 days, no Domain', () => {
		expect(deviceCookieName(H)).toBe(`__Host-lk_device_${H}`);
		const cookies = jar();
		setDeviceToken(cookies, H, TOKEN);
		const [name, value, opts] = cookies.set.mock.calls[0] as SetCall;
		expect([name, value]).toEqual([`__Host-lk_device_${H}`, TOKEN]);
		expect(opts).toEqual({
			path: '/',
			httpOnly: true,
			secure: true,
			sameSite: 'lax',
			maxAge: 180 * 24 * 3600
		});
		expect(opts).not.toHaveProperty('domain');
	});

	it('the session ref is __Host-lk_device_ref, Secure, 180 days', () => {
		const cookies = jar();
		setDeviceRef(cookies, H);
		const [name, , opts] = cookies.set.mock.calls[0] as SetCall;
		expect(name).toBe('__Host-lk_device_ref');
		expect(opts).toMatchObject({
			secure: true,
			httpOnly: true,
			path: '/',
			maxAge: 180 * 24 * 3600
		});
	});
});
