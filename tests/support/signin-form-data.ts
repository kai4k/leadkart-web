import type { ActionData } from '../../src/routes/(auth)/signin/$types';

/** The action's answer plus the extras a refusal carries (the form reads them past `ActionData`). */
export type SigninFormData = NonNullable<ActionData> & {
	attemptsLeft?: number;
	retryAfterSeconds?: number;
};

/** The sign-in action's answer as the form reads it: nothing refused, plus what the test sets. */
export const signinFormData = (over: Partial<SigninFormData> = {}): SigninFormData => ({
	values: { email: '' },
	fieldKeys: {},
	fieldMessages: {},
	formErrorKey: null,
	...over
});
