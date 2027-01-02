#!/usr/bin/env node
/**
 * Test fixed-wait gate: no Playwright `waitForTimeout` and no `networkidle` under tests/. A sleep or a quiet network
 * proves nothing about the page: the test passes on a slow machine for the wrong reason, or fails. Wait on what is
 * claimed (tests/e2e/helpers/page-settled-waits.ts, a locator assertion, `page.clock` for time). No allow comment.
 */
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSource, report, runGate, walk } from './lib/lint-source.mjs';

const text = (node) =>
	node.type === 'Literal'
		? node.value
		: node.type === 'TemplateElement'
			? node.value.cooked
			: undefined;

export function testFixedWaitViolations(source, rel) {
	const hits = [];
	walk(parseSource(source, rel), (node) => {
		if (node.type === 'CallExpression' && node.callee.property?.name === 'waitForTimeout')
			hits.push({ rule: 'wait-for-timeout', start: node.start });
		if (text(node) === 'networkidle') hits.push({ rule: 'network-idle', start: node.start });
	});
	return report(source, hits, []);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1]))
	runGate(
		'check-test-fixed-waits',
		'tests/**/*.{ts,js,mjs,svelte}',
		testFixedWaitViolations,
		'wait on the condition the test claims (tests/e2e/helpers/page-settled-waits.ts).'
	);
