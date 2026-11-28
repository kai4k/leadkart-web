/**
 * The factories for a Playwright spec (e2e, a11y, visual): the default seed is the test's title path (file, describe
 * blocks, title; not the browser project), so a screenshot's data is the same in every run, shard and browser, and a
 * retry replays the same values.
 */
import { test } from '@playwright/test';
import { addTitleSource } from './seed.ts';

addTitleSource(() => {
	let info: ReturnType<typeof test.info>;
	try {
		info = test.info();
	} catch {
		return undefined; // not inside a test, a hook or a fixture
	}
	return { title: info.titlePath, attempt: info.retry, repeat: info.repeatEachIndex };
});

export * from './index.ts';
