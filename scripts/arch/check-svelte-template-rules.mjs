#!/usr/bin/env node
/**
 * Svelte markup gate: oxlint reads only the <script> of a .svelte file, so the template rules live here. No `{@html}`,
 * no `target="_blank"` without `rel="noopener noreferrer"`, a `type` on every <button>, a key on every `{#each … as}`
 * that uses what it iterates, and no DOM writes to an element held by `bind:this` (Svelte owns that DOM).
 */
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSource, report, runGate, walk } from './lib/lint-source.mjs';

const RULES = [
	'no-at-html-tags',
	'no-target-blank',
	'button-has-type',
	'require-each-key',
	'valid-each-key',
	'no-dom-manipulating'
];

const DOM_METHODS = new Set(
	'appendChild insertBefore normalize removeChild replaceChild after append before insertAdjacentElement insertAdjacentHTML insertAdjacentText prepend remove replaceChildren replaceWith'.split(
		' '
	)
);
const DOM_PROPERTIES = new Set('textContent innerHTML outerHTML innerText outerText'.split(' '));

const attribute = (element, name) =>
	element.attributes.find((a) => a.type === 'Attribute' && a.name === name);
/** The text of an attribute written without `{…}`, else null. */
const staticValue = (attr) =>
	Array.isArray(attr?.value) && attr.value.every((part) => part.type === 'Text')
		? attr.value.map((part) => part.data).join('')
		: null;

function unsafeBlank(element) {
	if (staticValue(attribute(element, 'target')) !== '_blank') return false;
	const rel = (staticValue(attribute(element, 'rel')) ?? '').toLowerCase().split(/\s+/);
	if (rel.includes('noopener') && rel.includes('noreferrer')) return false;
	const href = attribute(element, 'href');
	if (!href) return element.attributes.some((a) => a.type === 'BindDirective' && a.name === 'href');
	const text = staticValue(href);
	return text === null || /^(?:\w+:|\/\/)/.test(text);
}

function badButtonType(element) {
	const type = attribute(element, 'type');
	if (type) {
		const text = staticValue(type);
		return text !== null && !['button', 'submit', 'reset'].includes(text);
	}
	return !element.attributes.some(
		(a) => a.type === 'SpreadAttribute' || (a.type === 'BindDirective' && a.name === 'type')
	);
}

function identifiers(node) {
	const names = new Set();
	walk(node, (child) => child.type === 'Identifier' && names.add(child.name));
	return names;
}

export function templateViolations(source, rel) {
	const ast = parseSource(source, rel);
	const hits = [];
	const hit = (rule, node) => hits.push({ rule, start: node.start });
	const bound = new Set();
	walk(ast.fragment, (node) => {
		if (node.type === 'HtmlTag') hit('no-at-html-tags', node);
		if (node.type === 'RegularElement' || node.type === 'SvelteElement') {
			if (unsafeBlank(node)) hit('no-target-blank', node);
			if (node.name === 'button' && badButtonType(node)) hit('button-has-type', node);
			for (const a of node.attributes)
				if (a.type === 'BindDirective' && a.name === 'this' && a.expression.type === 'Identifier')
					bound.add(a.expression.name);
		}
		if (node.type === 'EachBlock' && node.context) {
			if (!node.key) hit('require-each-key', node);
			else {
				const used = identifiers(node.key);
				const own = identifiers(node.context);
				if (node.index) own.add(node.index);
				if (![...own].some((name) => used.has(name))) hit('valid-each-key', node);
			}
		}
	});
	walk([ast.instance, ast.module, ast.fragment], (node) => {
		const call = node.type === 'CallExpression';
		if (!call && node.type !== 'AssignmentExpression') return;
		const target = call ? node.callee : node.left;
		if (target.type !== 'MemberExpression' || !bound.has(target.object.name)) return;
		const name = target.computed ? target.property.value : target.property.name;
		if ((call ? DOM_METHODS : DOM_PROPERTIES).has(name)) hit('no-dom-manipulating', node);
	});
	return report(source, hits, RULES);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1]))
	runGate(
		'check-svelte-template-rules',
		'src/**/*.svelte',
		templateViolations,
		'fix the markup; a deliberate exception takes `<!-- lint-allow <rule> -- reason -->` above it.'
	);
