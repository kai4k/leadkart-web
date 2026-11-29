import { resetMock } from './mock.ts';

/**
 * A worker's tests run one after another against that worker's ONE mock Go API: whatever a test registers stays
 * until something clears it. Run a test
 * between two resets (before: nothing of the previous test; after, even on failure: nothing for the next)
 * so isolation is the shared fixture's job, not a `beforeEach` each spec must remember.
 */
export async function withFreshMock(
	use: () => Promise<void>,
	reset: () => Promise<void> = resetMock
): Promise<void> {
	await reset();
	try {
		await use();
	} finally {
		await reset();
	}
}
