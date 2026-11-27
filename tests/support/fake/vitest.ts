/**
 * The factories for a Vitest test: the default seed is the test's file and name (`expect.getState()`), so a unit
 * test's data is the same on every run and every machine.
 */
import { relative } from 'node:path';
import { expect } from 'vitest';
import { addTitleSource } from './seed.ts';

addTitleSource(() => {
	const { currentTestName, testPath } = expect.getState();
	if (!currentTestName) return undefined;
	return { title: [testPath ? relative(process.cwd(), testPath) : '', currentTestName] };
});

export * from './index.ts';
