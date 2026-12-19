import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MFA_CODE_PATTERNS, normaliseCode } from '#lib/features/auth/mfa.ts';

describe('normaliseCode', () => {
	it('accepts exactly the two shapes of the contract', () => {
		const spec = readFileSync('src/lib/api/generated/openapi.yaml', 'utf8').replace(/\r\n/g, '\n');
		const block = spec.slice(spec.indexOf('\n    MfaCode:'));
		const patterns = [...block.matchAll(/pattern: '([^']+)'/g)].slice(0, 2).map((m) => m[1]);
		expect(MFA_CODE_PATTERNS.map((p) => p.source)).toEqual(patterns);
	});

	it('trims spaces and lowercases, and names the kind', () => {
		expect(normaliseCode(' 123 456 ')).toEqual({ kind: 'totp', code: '123456' });
		expect(normaliseCode('ABCDE-fgh23')).toEqual({ kind: 'recovery', code: 'abcde-fgh23' });
		expect(normaliseCode('abcdefgh23')).toEqual({ kind: 'recovery', code: 'abcdefgh23' });
		for (const bad of ['', '12345', '1234567', 'abcde-fgh10', 'abc']) {
			expect(normaliseCode(bad)).toBeNull();
		}
	});
});
