/** A `createStepUp` that asks nothing: for a surface mounted without a QueryClient, where no code is ever asked. */
import type { StepUp } from '#lib/features/auth/index.ts';

export const createStepUp = (): StepUp => ({
	needed: false,
	error: null,
	code: '',
	require: () => {},
	answer: () => undefined,
	submit: () => Promise.resolve(),
	watch: (run) => run(),
	says: () => false,
	reset: () => {}
});
