/**
 * Marks every call chain of each `export const` initialiser `/*#__PURE__*\/`, nested ones included: the contract's
 * schemas are Zod builder calls, which a bundler cannot prove free of side effects. A pure-marked call is dropped when
 * its value is unused, but only if its arguments are free of side effects too: one unmarked `z.array(Other)` deep in
 * an unused schema keeps the call, `Other` and all `Other` names. Marked through and through, an unused schema goes
 * whole.
 *
 * A chain (`z.string().uuid()`, `Other.optional()`) gets one mark, before its start, which the bundler reads as the
 * mark of the outermost call. Strings, regular expressions and function bodies are left alone (the source is parsed,
 * not pattern-matched); `skip` names the initialisers that are not schemas (the bag, the endpoints table).
 */
import ts from 'typescript';

const MARK = '/*#__PURE__*/ ';

/**
 * The outermost call of a chain: not the callee's object of a call around it.
 * @param {import('typescript').CallExpression} node
 */
function isChainHead(node) {
	const parent = node.parent;
	if (ts.isPropertyAccessExpression(parent) && parent.expression === node) {
		const grand = parent.parent;
		if (ts.isCallExpression(grand) && grand.expression === parent) return false;
	}
	return true;
}

/**
 * The innermost start of a chain: where its first callee begins (`z` of `z.string().uuid()`).
 * @param {import('typescript').CallExpression} call
 * @param {import('typescript').SourceFile} source
 */
function chainStart(call, source) {
	return call.getStart(source);
}

/**
 * @param {string} code
 * @param {{ skip?: readonly string[] }} [options]
 * @returns {string}
 */
export function markPureCalls(code, { skip = [] } = {}) {
	const source = ts.createSourceFile('contract.ts', code, ts.ScriptTarget.Latest, true);
	const skipped = new Set(skip);
	/** @type {Set<number>} */
	const at = new Set();

	/** @param {import('typescript').Node} node */
	const visit = (node) => {
		// a function body runs later, if ever: nothing to mark inside it
		if (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) return;
		if (ts.isCallExpression(node) && isChainHead(node)) at.add(chainStart(node, source));
		ts.forEachChild(node, visit);
	};

	for (const statement of source.statements) {
		if (!ts.isVariableStatement(statement)) continue;
		for (const decl of statement.declarationList.declarations) {
			if (!decl.initializer || !ts.isIdentifier(decl.name) || skipped.has(decl.name.text)) continue;
			visit(decl.initializer);
		}
	}

	let out = code;
	for (const pos of [...at].sort((a, b) => b - a)) {
		if (code.slice(Math.max(0, pos - MARK.length), pos) === MARK) continue;
		out = out.slice(0, pos) + MARK + out.slice(pos);
	}
	return out;
}
