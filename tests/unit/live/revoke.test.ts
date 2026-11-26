import { describe, expect, it, vi } from 'vitest';
import { revokeSession } from '../../live/revoke.ts';

const state = {
	cookies: [
		{ name: 'lk_access', value: 'acc', domain: 'localhost', path: '/' },
		{ name: 'lk_refresh', value: 'ref', domain: 'localhost', path: '/auth/refresh' },
		{ name: 'lk_csrf', value: 'tok', domain: 'localhost', path: '/' },
		{ name: 'other', value: 'x', domain: 'example.com', path: '/' }
	]
};

describe('revokeSession: the live suite signs the Super Admin out so the saved refresh token dies', () => {
	it('POSTs /auth/logout with the saved cookies of that host and the csrf header', async () => {
		const send = vi.fn(() => Promise.resolve(new Response('{"ok":true}', { status: 200 })));
		await revokeSession(state, 'http://localhost:5181', send as unknown as typeof fetch);
		const [url, init] = send.mock.calls[0] as unknown as [string, RequestInit];
		expect(url).toBe('http://localhost:5181/auth/logout');
		expect(init.method).toBe('POST');
		const headers = new Headers(init.headers);
		expect(headers.get('x-csrf-token')).toBe('tok');
		const cookie = headers.get('cookie')!;
		expect(cookie).toContain('lk_access=acc');
		expect(cookie).toContain('lk_refresh=ref');
		expect(cookie).toContain('lk_csrf=tok');
		expect(cookie).not.toContain('other=');
	});

	it('an answer that is not ok throws, so the cleanup says the session was left active', async () => {
		const send = vi.fn(() => Promise.resolve(new Response(null, { status: 403 })));
		await expect(
			revokeSession(state, 'http://localhost:5181', send as unknown as typeof fetch)
		).rejects.toThrow(/403/);
	});

	it('no cookies saved: nothing to revoke, nothing sent', async () => {
		const send = vi.fn();
		await revokeSession({ cookies: [] }, 'http://localhost:5181', send as unknown as typeof fetch);
		expect(send).not.toHaveBeenCalled();
	});
});
