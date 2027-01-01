#!/usr/bin/env node
/**
 * Test type-cast gate: no cast under tests/ whose type holds `never` or `any`. It switches the type check off for a fake,
 * which then drifts from the real shape unnoticed. Build a typed fake (tests/support), or give deliberately invalid
 * input a `// @ts-expect-error <reason>`. There is no allow comment.
 */
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSource, report, runGate, walk } from './lib/lint-source.mjs';

const OPEN_TYPES = new Set(['TSNeverKeyword', 'TSAnyKeyword']);

/** A function type's own parameters and return are how it is written (`(...a: never[]) => void`), not a hole. */
function hasOpenType(type) {
	if (!type || typeof type !== 'object') return false;
	if (Array.isArray(type)) return type.some(hasOpenType);
	if (OPEN_TYPES.has(type.type)) return true;
	if (type.type === 'TSFunctionType' || type.type === 'TSConstructorType') return false;
	return Object.values(type).some(hasOpenType);
}

export function testTypeCastViolations(source, rel) {
	const hits = [];
	walk(parseSource(source, rel), (node) => {
		if (node.type !== 'TSAsExpression' && node.type !== 'TSTypeAssertion') return;
		if (hasOpenType(node.typeAnnotation)) hits.push({ rule: 'test-type-cast', start: node.start });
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
