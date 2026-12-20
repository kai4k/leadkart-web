/** The mock Go answers the challenge route as Go without a captcha key does, so a sign-in spec registers nothing. */
import { describe, expect, it } from 'vitest';
import { createBuiltIns } from '../../e2e/mock-server/built-ins.mjs';

describe('the mock Go API, sign-in challenges', () => {
	it('answers captcha_not_configured unless a spec registered a challenge', () => {
		const answer = createBuiltIns().handle(
			'GET',
			'/api/v1/auth/login/challenges',
			new URLSearchParams(),
			''
		);
		expect(answer).toEqual({
			status: 404,
			body: { error: 'captcha_not_configured', message: 'captcha_not_configured' }
		});
	});
});
