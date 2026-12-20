/**
 * The solution the browser sends is the one Go verifies (altcha-lib-go v2.5.0 `Payload`, ADR 0093). The challenge is
 * a real one: built by altcha-lib-go as internal/identity/app/command/captcha.go builds it (HMAC key
 * 'test-captcha-key', counter 1234), solved here by the same derivation the worker runs.
 */
import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { solveChallenge } from 'altcha-lib';
import { deriveKey } from 'altcha-lib/algorithms/web/pbkdf2';
import { encodeCaptcha } from '#lib/features/auth/captcha-solver.ts';
import { CaptchaChallenge } from '#lib/api/generated/contract/auth.ts';

const FROM_GO =
	'{"parameters":{"algorithm":"PBKDF2/SHA-256","nonce":"e633423ac127873abad87b023c759076","salt":"0edd28b4b3ad0bbcde437c39205f112a","cost":5000,"keyLength":32,"keyPrefix":"36b21f0e71b1bfce5c87a2d3c539a037","keySignature":"39ec7d8b17bdffac9c9431ad7a9b79f8eb23e6b0af60000a9a22cd9d3fae1141","expiresAt":4102444800},"signature":"2698e19268146a041c0241b8679ad99e6b152b108c977ec85498c5ccdfb1734a"}';

const KEY = 'test-captcha-key';
const hmac = (secret: string, data: string | Buffer) =>
	createHmac('sha256', secret).update(data).digest('hex');

describe('the captcha payload', () => {
	it('keeps every field of the challenge through the gateway schema', () => {
		const sent = JSON.parse(FROM_GO) as { parameters: object };
		const later = { ...sent, parameters: { ...sent.parameters, memoryCost: 1 }, extra: 'kept' };
		expect(CaptchaChallenge.parse(later)).toEqual(later);
	});

	it('is base64 JSON {challenge, solution} that passes the checks Go makes', async () => {
		const challenge = CaptchaChallenge.parse(JSON.parse(FROM_GO));
		const solution = await solveChallenge({ challenge, deriveKey });
		const payload = JSON.parse(atob(encodeCaptcha(challenge, solution!))) as {
			challenge: typeof challenge;
			solution: { counter: number; derivedKey: string; time: number };
		};
		expect(payload.challenge).toEqual(JSON.parse(FROM_GO));
		expect(payload.solution.counter).toBe(1234);
		expect(payload.solution.derivedKey.startsWith(challenge.parameters.keyPrefix)).toBe(true);
		expect(typeof payload.solution.time).toBe('number');
		// Go derives nothing: the posted key is checked against the signed key signature
		const keySigKey = hmac(KEY, 'altcha-key-sig');
		expect(hmac(keySigKey, Buffer.from(payload.solution.derivedKey, 'hex'))).toBe(
			challenge.parameters.keySignature
		);
	}, 60_000);
});
