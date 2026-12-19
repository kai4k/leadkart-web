import { afterEach, describe, expect, it, vi } from 'vitest';
import { nextTotp, totpAt } from '../../live/totp.ts';

/** The RFC 6238 seed `12345678901234567890` in base32. */
const SEED = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';

afterEach(() => {
	vi.useRealTimers();
});

describe('the live suite authenticator', () => {
	it('answers the RFC 6238 SHA-1 codes (six digits)', () => {
		expect(totpAt(SEED, Math.floor(59 / 30))).toBe('287082');
		expect(totpAt(SEED, Math.floor(1_111_111_109 / 30))).toBe('081804');
		expect(totpAt(SEED, Math.floor(2_000_000_000 / 30))).toBe('279037');
	});

	it('nextTotp waits for the next step instead of reusing one', async () => {
		vi.useFakeTimers({ now: 59_000 });
		const secret = 'JBSWY3DPEHPK3PXP';
		await expect(nextTotp(secret)).resolves.toBe(totpAt(secret, 1));
		const second = vi.fn();
		void nextTotp(secret).then(second);
		await vi.advanceTimersByTimeAsync(900);
		expect(second).not.toHaveBeenCalled();
		await vi.advanceTimersByTimeAsync(100);
		expect(second).toHaveBeenCalledWith(totpAt(secret, 2));
	});
});
