#!/usr/bin/env node
/**
 * Navigation gate: every in-app `<a href>`, `goto()`, `pushState()` and `replaceState()` takes a URL built by
 * `resolve()` or `asset()` from $app/paths (followed by nothing, `?…` or `#…`), so a renamed route fails the type
 * check instead of linking to a 404. A URL that arrives already resolved (a prop, nav config) says so with
 * `lint-allow navigation-without-resolve -- <who resolved it>`.
 */
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSource, report, runGate, walk } from './lib/lint-source.mjs';

const RULE = 'navigation-without-resolve';
const WRAPPERS = new Set([
	'TSAsExpression',
	'TSSatisfiesExpression',
	'TSNonNullExpression',
	'TSTypeAssertion'
]);

/** The imports that matter, and the constants whose one declaration a URL may be followed through. */
function namesOf(ast) {
	const resolvers = new Set();
	const namespaces = new Set();
	const navigation = new Map();
	const constants = new Map();
	const declared = new Map();
	walk(ast, (node, parent) => {
		if (node.type === 'ImportDeclaration') {
			for (const s of node.specifiers) {
				const imported = s.imported?.name;
				if (node.source.value === '$app/paths') {
					if (s.type === 'ImportNamespaceSpecifier') namespaces.add(s.local.name);
					else if (imported === 'resolve' || imported === 'asset') resolvers.add(s.local.name);
				} else if (node.source.value === '$app/navigation') navigation.set(s.local.name, imported);
			}
		}
		if (node.type === 'VariableDeclarator' && node.id.type === 'Identifier') {
			declared.set(node.id.name, (declared.get(node.id.name) ?? 0) + 1);
			if (parent.kind === 'const' && node.init) constants.set(node.id.name, node.init);
		}
	});
	for (const [name, count] of declared) if (count > 1) constants.delete(name);
	return { resolvers, namespaces, navigation, constants };
}

const textOf = (part) => {
	if (part.type === 'Text') return part.data;
	if (part.type === 'TemplateElement') return part.value.raw;
	return part.type === 'Literal' && typeof part.value === 'string' ? part.value : null;
};

function isResolveCall(node, names) {
	if (node.type !== 'CallExpression') return false;
	const { callee } = node;
	if (callee.type === 'Identifier') return names.resolvers.has(callee.name);
	return (
		callee.type === 'MemberExpression' &&
		names.namespaces.has(callee.object.name) &&
		['resolve', 'asset'].includes(callee.property.name)
	);
}

const isResolvedType = (type) => type?.typeName?.name === 'ResolvedPathname';

/** Whether every URL that `parts` (concatenated) can be satisfies `test(firstPart, rest)`. */
function startsWell(parts, names, test, seen = new Set()) {
	const [first, ...rest] = parts;
	if (first === undefined) return test(null, []);
	const again = (next, visited = seen) => startsWell(next, names, test, visited);
	if (textOf(first) === '') return again(rest);
	if (first.type === 'ExpressionTag') return again([first.expression, ...rest]);
	// `as ResolvedPathname` is the author's word that resolve() built it, as the type check holds them to it
	if (first.type === 'TSAsExpression' && isResolvedType(first.typeAnnotation)) return true;
	if (WRAPPERS.has(first.type)) return again([first.expression, ...rest]);
	if (first.type === 'CallExpression' && first.callee.name === '$derived')
		return again([first.arguments[0], ...rest]);
	if (first.type === 'BinaryExpression' && first.operator === '+')
		return again([first.left, first.right, ...rest]);
	if (first.type === 'TemplateLiteral') {
		const inner = [...first.quasis, ...first.expressions].sort((a, b) => a.start - b.start);
		return again([...inner, ...rest]);
	}
	if (first.type === 'ConditionalExpression')
		return again([first.consequent, ...rest]) && again([first.alternate, ...rest]);
	if (first.type === 'Identifier' && names.constants.has(first.name) && !seen.has(first.name))
		return again([names.constants.get(first.name), ...rest], new Set([...seen, first.name]));
	return test(first, rest);
}

const isSuffix = (part) => part === null || /^[?#]/.test(textOf(part) ?? '');

function allowed(parts, names, { link = false, empty = false }) {
	return startsWell(parts, names, (first, rest) => {
		if (first === null) return empty;
		const text = textOf(first);
		if (text !== null) return /^[?#]/.test(text) || (link && /^[+a-z]*:/i.test(text));
		if (link && rest.length === 0) {
			if (first.type === 'Literal' && first.value === null) return true;
			if (first.type === 'Identifier' && first.name === 'undefined') return true;
		}
		return isResolveCall(first, names) && startsWell(rest, names, isSuffix);
	});
}

const partsOf = (value) => (Array.isArray(value) ? value : [value]);

const isExternal = (element) =>
	element.attributes.some(
		(a) =>
			a.name === 'rel' &&
			partsOf(a.value).some((part) => /(^|\s)external(\s|$)/.test(part.data ?? ''))
	);

const isShallow = (options) =>
	options?.type === 'ObjectExpression' &&
	options.properties.some((p) => p.key?.name === 'shallow' && p.value.value === true);

export function navigationViolations(source, rel) {
	const ast = parseSource(source, rel);
	const names = namesOf(ast);
	const hits = [];
	walk(ast, (node) => {
		if (node.type === 'RegularElement' && node.name === 'a') {
			const href = node.attributes.find((a) => a.type === 'Attribute' && a.name === 'href');
			if (href && href.value !== true && !isExternal(node)) {
				if (!allowed(partsOf(href.value), names, { link: true }))
					hits.push({ rule: RULE, start: node.start });
			}
		}
		if (node.type === 'CallExpression' && node.arguments.length > 0) {
			const imported = names.navigation.get(node.callee.name);
			if (!['goto', 'pushState', 'replaceState'].includes(imported)) return;
			const empty = imported !== 'goto' || isShallow(node.arguments[1]);
			if (!allowed([node.arguments[0]], names, { empty }))
				hits.push({ rule: RULE, start: node.start });
		}
	});
	return report(source, hits, [RULE]);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1]))
	runGate(
		'check-navigation-resolve',
		'src/**/*.{ts,svelte}',
		navigationViolations,
		"build the URL with resolve() from '$app/paths'."
	);
