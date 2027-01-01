#!/usr/bin/env node
/**
 * Restricted-syntax gate (oxlint has no `no-restricted-syntax`): no `process.env` (use $app/env), no
 * `instanceof Error` (match an ApiError subclass) and no `throw new Error` (throw a typed error). Code outside the
 * SvelteKit app (tests, tools, server.ts) and the server-only modules are exempt.
 */
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSource, report, runGate, walk } from './lib/lint-source.mjs';

const RULES = ['process-env', 'instanceof-error', 'throw-new-error'];

const EXEMPT = [
	/^(tests|scripts)\//,
	/\.(test|spec)\.[jt]s$/,
	/^[^/]*\.config\.\w+$/,
	/^server\.ts$/,
	/^src\/lib\/server\//,
	/^src\/hooks\.server\.ts$/,
	/^src\/routes\/(.*\/)?\+(server|page\.server|layout\.server)\.ts$/
];

const isName = (node, name) => node?.type === 'Identifier' && node.name === name;

function ruleOf(node) {
	if (node.type === 'MemberExpression' && isName(node.object, 'process'))
		return isName(node.property, 'env') ? 'process-env' : null;
	if (node.type === 'BinaryExpression' && node.operator === 'instanceof')
		return isName(node.right, 'Error') ? 'instanceof-error' : null;
	if (node.type === 'ThrowStatement' && node.argument?.type === 'NewExpression')
		return isName(node.argument.callee, 'Error') ? 'throw-new-error' : null;
	return null;
}

export function restrictedSyntaxViolations(source, rel) {
	if (EXEMPT.some((pattern) => pattern.test(rel))) return [];
	const hits = [];
	walk(parseSource(source, rel), (node) => {
		const rule = ruleOf(node);
		if (rule) hits.push({ rule, start: node.start });
	});
	return report(source, hits, RULES);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1]))
	runGate(
		'check-restricted-syntax',
		'src/**/*.{ts,js,svelte}',
		restrictedSyntaxViolations,
		'use $app/env, or a typed ApiError subclass.'
	);
