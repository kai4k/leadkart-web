#!/usr/bin/env node
/**
 * Test type-cast gate: no `as never` or `as any` under tests/. Either one switches the type check off for a fake,
 * which then drifts from the real shape unnoticed. Build a typed fake (tests/support), or give deliberately invalid
 * input a `// @ts-expect-error <reason>`. There is no allow comment.
 */
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSource, report, runGate, walk } from './lib/lint-source.mjs';

const OPEN_TYPES = new Set(['TSNeverKeyword', 'TSAnyKeyword']);

export function testTypeCastViolations(source, rel) {
	const hits = [];
	walk(parseSource(source, rel), (node) => {
		if (node.type !== 'TSAsExpression' && node.type !== 'TSTypeAssertion') return;
		const type = node.typeAnnotation;
		const element = type.type === 'TSArrayType' ? type.elementType : type;
		if (OPEN_TYPES.has(element.type)) hits.push({ rule: 'test-type-cast', start: node.start });
	});
	return report(source, hits, []);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1]))
	runGate(
		'check-test-type-casts',
		'tests/**/*.{ts,js,mjs,svelte}',
		testTypeCastViolations,
		'build a typed fake (tests/support), or `// @ts-expect-error <reason>` for deliberately invalid input.'
	);
