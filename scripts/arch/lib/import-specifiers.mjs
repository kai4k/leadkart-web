/**
 * What a source file imports and which strings it holds, read from its syntax tree: a comment, or a fixture
 * inside a string, is not an import, and a comment mark inside a string hides nothing.
 */
import { parseSource, walk } from './lint-source.mjs';

const lineOf = (/** @type {string} */ src, /** @type {number} */ offset) =>
	src.slice(0, offset).split('\n').length;
const textOf = (/** @type {any} */ node) =>
	node?.type === 'Literal' && typeof node.value === 'string'
		? node.value
		: node?.type === 'TemplateLiteral' && node.expressions.length === 0
			? node.quasis[0].value.cooked
			: undefined;

const isRequire = (/** @type {any} */ callee) =>
	callee.name === 'require' ||
	(callee.type === 'MemberExpression' &&
		callee.object.name === 'require' &&
		callee.property.name === 'resolve');

/** @param {any} node */
function moduleNode(node) {
	switch (node.type) {
		case 'ImportDeclaration':
		case 'ExportNamedDeclaration':
		case 'ExportAllDeclaration':
		case 'ImportExpression':
			return node.source;
		case 'TSImportType':
			return node.source ?? node.argument?.literal ?? node.argument;
		case 'CallExpression':
			return isRequire(node.callee) ? node.arguments[0] : undefined;
	}
}

/**
 * Every `import`, `export … from`, `import()` and `require()` of a `.ts`, `.js` or `.svelte` file.
 * `names` are the names an `import { … }` takes from the module.
 *
 * @param {string} src
 * @param {string} [filename] says which language `src` is
 * @returns {Array<{ line: number, specifier: string, names: string[] }>}
 */
export function importSpecifiers(src, filename = 'source.ts') {
	/** @type {Array<{ line: number, specifier: string, names: string[] }>} */
	const found = [];
	walk(parseSource(src, filename), (node) => {
		const from = moduleNode(node);
		const specifier = textOf(from);
		if (specifier === undefined) return;
		const names = (node.specifiers ?? []).flatMap((/** @type {any} */ s) => s.imported?.name ?? []);
		found.push({ line: lineOf(src, from.start), specifier, names });
	});
	return found.sort((a, b) => a.line - b.line);
}

/**
 * Every string and template text of a file.
 *
 * @param {string} src
 * @param {string} [filename]
 * @returns {Array<{ line: number, value: string }>}
 */
export function stringLiterals(src, filename = 'source.ts') {
	/** @type {Array<{ line: number, value: string }>} */
	const found = [];
	walk(parseSource(src, filename), (node) => {
		const value = node.type === 'TemplateElement' ? node.value.cooked : textOf(node);
		// a template with no expression is read by its one TemplateElement
		if (typeof value === 'string' && node.type !== 'TemplateLiteral')
			found.push({ line: lineOf(src, node.start), value });
	});
	return found;
}

/**
 * True when `specifier` is `pkg` or a subpath of it (`bits-ui`, `bits-ui/internal`).
 * @param {string} specifier
 * @param {string} pkg
 */
export function isPackage(specifier, pkg) {
	return specifier === pkg || specifier.startsWith(`${pkg}/`);
}
