/**
 * Splits the stripped openapi-zod-client output into one module per schema, so a page loads only the schemas it reads
 * (owner, 2026-12-04: the shared diet). A bundler places a whole module in one chunk, so a module of many schemas put
 * all of them wherever any one was read: the one ~330-schema module sat in the chunk every app loads, and a module per
 * tag still put Purchase's whole contract on Home for its one summary.
 *
 *   src/lib/api/generated/contract/schema/<Name>.ts  one schema, importing the schemas it names
 *   src/lib/api/generated/contract/<tag>.ts          re-exports every schema the tag's operations reach (by $ref,
 *                                                    transitively, or by name in the endpoints table), the ones
 *                                                    other tags reach too included: a feature imports its
 *                                                    operations' contract here, and only here (eslint
 *                                                    CONTRACT_PATTERNS). It declares nothing, so a reader loads
 *                                                    only the schemas it names.
 *   src/lib/api/generated/openapi-zod.ts             every schema again (those no operation reaches too), the
 *                                                    `schemas` bag and the `endpoints` table: the whole contract,
 *                                                    for tests and tools
 *
 * A tag's module name is the tag in kebab case (`Platform` and `platform` are one module: a case-insensitive file
 * system cannot hold both; `Permission Requests` is `permission-requests`); two schema names that differ only in case
 * fail for the same reason. Code is read with the TypeScript parser, so a string, template or regex literal never
 * hides or invents a reference. The output is deterministic (the generator's order, imports sorted) and `contract/` is
 * rewritten whole, so `openapi:check` sees an added, changed or removed module.
 *
 *   node scripts/split-contract.mjs <stripped openapi-zod.ts> <openapi.yaml>
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { argv } from 'node:process';
import ts from 'typescript';
import { parse } from 'yaml';

const [file, specFile] = argv.slice(2);
if (!file || !specFile) {
	console.error('Usage: node scripts/split-contract.mjs <openapi-zod.ts> <openapi.yaml>');
	process.exit(1);
}
const CONTRACT_DIR = join(dirname(file), 'contract');
const SCHEMA_DIR = 'schema';
const METHODS = new Set(['get', 'post', 'put', 'patch', 'delete']);

function fail(message) {
	console.error(`[split-contract] ${message}`);
	process.exit(1);
}

/** The index of the first `marker` at or after `from`; fails when the generator's shape changed. */
function indexOrFail(text, marker, from = 0) {
	const i = text.indexOf(marker, from);
	if (i === -1) fail(`expected ${JSON.stringify(marker.trim())}: generator output shape changed?`);
	return i;
}

const text = readFileSync(file, 'utf8');
const IMPORT_Z = 'import { z } from "zod";\n';
const iImport = indexOrFail(text, IMPORT_Z);
const iBag = indexOrFail(text, '\nexport const schemas = {', iImport);
const iTable = indexOrFail(text, '\n/** One operation in api/openapi.yaml.', iBag);
const header = text.slice(0, iImport);
const bag = text.slice(iBag, iTable);
const table = text.slice(iTable);

/** Each schema declaration, in the generator's order (which declares a schema before its first use). */
const decls = text
	.slice(iImport + IMPORT_Z.length, iBag)
	.split(/\n(?=export const )/)
	.map((s) => s.trim())
	.filter(Boolean)
	.map((source) => {
		const m = /^export const ([A-Za-z_]\w*) = /.exec(source);
		if (!m) fail(`not a schema declaration: ${source.slice(0, 80)}`);
		return { name: m[1], source };
	});
const names = new Set(decls.map((d) => d.name));

const parseTs = (code) =>
	ts.createSourceFile('contract.ts', code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);

/** The schema names `node` refers to: an identifier in value position, not a property, key or declared name. */
function mentioned(node, found = new Set()) {
	if (ts.isIdentifier(node) && names.has(node.text)) {
		const p = node.parent;
		const declares =
			((ts.isPropertyAccessExpression(p) ||
				ts.isPropertyAssignment(p) ||
				ts.isVariableDeclaration(p)) &&
				p.name === node) ||
			ts.isPropertySignature(p);
		if (!declares) found.add(node.text);
	}
	ts.forEachChild(node, (child) => void mentioned(child, found));
	return found;
}
const deps = new Map(decls.map(({ name, source }) => [name, [...mentioned(parseTs(source))]]));

/** A tag as a module name: kebab case (`Permission Requests` -> `permission-requests`). */
function moduleOf(tag) {
	const name = String(tag)
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
	if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name))
		fail(`tag ${JSON.stringify(tag)} makes no module name`);
	if (name === SCHEMA_DIR)
		fail(`tag ${JSON.stringify(tag)} would collide with contract/${SCHEMA_DIR}/`);
	return name;
}

// each operation's tag, by `method path` (the table writes `{id}` as `:id`)
const spec = parse(readFileSync(specFile, 'utf8'));
const tagOf = new Map();
/** The component schemas `node` names by `$ref`, through referenced responses, bodies and parameters. */
function refsOf(node, found = new Set(), seen = new Set()) {
	if (Array.isArray(node)) node.forEach((n) => refsOf(n, found, seen));
	else if (node && typeof node === 'object') {
		const ref = node.$ref;
		if (typeof ref === 'string' && ref.startsWith('#/') && !seen.has(ref)) {
			seen.add(ref);
			const m = /^#\/components\/schemas\/([^/]+)$/.exec(ref);
			if (m) found.add(m[1]);
			else
				refsOf(
					ref
						.slice(2)
						.split('/')
						.reduce((o, k) => o?.[k], spec),
					found,
					seen
				);
		}
		for (const [k, v] of Object.entries(node)) if (k !== '$ref') refsOf(v, found, seen);
	}
	return found;
}
/** A component schema the generator inlines into the table (a simple one) is still its operation's, by `$ref`. */
const refsByOp = new Map();
for (const [path, ops] of Object.entries(spec.paths ?? {})) {
	for (const [method, op] of Object.entries(ops ?? {})) {
		// the generator leaves deprecated operations out of the table (no `--with-deprecated`)
		if (!METHODS.has(method) || op?.deprecated) continue;
		const tags = op?.tags ?? [];
		if (tags.length !== 1)
			fail(`${method} ${path} has ${tags.length} tags; one module per operation needs one`);
		const key = `${method} ${path.replace(/\{(\w+)\}/g, ':$1')}`;
		tagOf.set(key, moduleOf(tags[0]));
		refsByOp.set(
			key,
			[...refsOf(op), ...refsOf(ops.parameters ?? [])].filter((n) => names.has(n))
		);
	}
}
if (tagOf.size === 0) fail('the spec has no operations');

// every operation by name, and those Go refuses an impersonation session
const operations = [];
const refused = [];
for (const [path, ops] of Object.entries(spec.paths ?? {})) {
	if (!path.startsWith('/api/v1/')) continue;
	for (const [method, op] of Object.entries(ops ?? {})) {
		if (!METHODS.has(method)) continue;
		const name = `${method.toUpperCase()} ${path.slice('/api'.length)}`;
		operations.push(name);
		if (op?.['x-impersonation-refused'] === true) refused.push(name);
	}
}
if (refused.length === 0) fail('the spec marks no operation x-impersonation-refused');

/** The endpoints table's entries (`{ method, path, … }`), parsed. */
function tableEntries() {
	let list;
	const find = (node) => {
		if (
			ts.isVariableDeclaration(node) &&
			ts.isIdentifier(node.name) &&
			node.name.text === 'endpoints' &&
			node.initializer &&
			ts.isArrayLiteralExpression(node.initializer)
		)
			list = node.initializer;
		else ts.forEachChild(node, find);
	};
	find(parseTs(table));
	if (!list) fail('no `endpoints` table: generator output shape changed?');
	return list.elements.map((entry) => {
		const prop = (key) => {
			const p = ts.isObjectLiteralExpression(entry)
				? entry.properties.find(
						(q) => ts.isPropertyAssignment(q) && ts.isIdentifier(q.name) && q.name.text === key
					)
				: undefined;
			return p && ts.isStringLiteral(p.initializer) ? p.initializer.text : undefined;
		};
		const method = prop('method');
		const path = prop('path');
		if (!method || !path)
			fail(`an endpoints entry has no method or path: ${entry.getText().slice(0, 80)}`);
		return { key: `${method} ${path}`, node: entry };
	});
}

// the tags that reach each schema: an operation's own schemas, then what they name
const reachedBy = new Map([...names].map((n) => [n, new Set()]));
const entries = tableEntries();
if (entries.length !== tagOf.size) {
	fail(`the endpoints table has ${entries.length} operations, the spec ${tagOf.size}`);
}
for (const { key, node } of entries) {
	const tag = tagOf.get(key);
	if (!tag) fail(`no tag for ${key}`);
	const stack = [...mentioned(node), ...refsByOp.get(key)];
	while (stack.length) {
		const n = stack.pop();
		if (reachedBy.get(n).has(tag)) continue;
		reachedBy.get(n).add(tag);
		stack.push(...deps.get(n));
	}
}
// a tag's module lists every schema its operations reach (a schema two tags reach is in both); a schema no operation
// reaches is in openapi-zod.ts only
const tags = new Map();
for (const d of decls) {
	for (const tag of reachedBy.get(d.name)) {
		if (!tags.has(tag)) tags.set(tag, []);
		tags.get(tag).push(d.name);
	}
}
const order = [...tags.keys()].sort();

const BANNER = (what) => `/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with \`npm run openapi:codegen\`.
 *
 * ${what}
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
`;
const byFile = new Map();
for (const { name } of decls) {
	const clash = byFile.get(name.toLowerCase());
	if (clash)
		fail(`${clash} and ${name} differ only in case: a case-insensitive file system holds one file`);
	byFile.set(name.toLowerCase(), name);
}

rmSync(CONTRACT_DIR, { recursive: true, force: true });
mkdirSync(join(CONTRACT_DIR, SCHEMA_DIR), { recursive: true });
for (const d of decls) {
	const imports = [];
	if (/\bz\./.test(d.source)) imports.push(IMPORT_Z.trim());
	for (const n of deps
		.get(d.name)
		.filter((n) => n !== d.name)
		.sort())
		imports.push(`import { ${n} } from "./${n}";`);
	const body = `${BANNER(`The \`${d.name}\` schema of leadkart-go/api/openapi.yaml.`)}${imports.join('\n')}\n\n${d.source}\n`;
	writeFileSync(join(CONTRACT_DIR, SCHEMA_DIR, `${d.name}.ts`), body, 'utf8');
}
for (const tag of order) {
	const what = `Every schema the \`${tag}\` operations of leadkart-go/api/openapi.yaml reach: a feature imports its contract here.`;
	const lines = tags.get(tag).map((n) => `export { ${n} } from "./${SCHEMA_DIR}/${n}";`);
	writeFileSync(join(CONTRACT_DIR, `${tag}.ts`), `${BANNER(what)}${lines.join('\n')}\n`, 'utf8');
}

// the whole contract again: every schema by name (in the generator's order: a namespace import lists them so), the
// bag and the table
const allImports = decls
	.map((d) => `import { ${d.name} } from "./contract/${SCHEMA_DIR}/${d.name}";`)
	.join('\n');
const allExports = `export { ${decls.map((d) => d.name).join(', ')} };`;
writeFileSync(file, `${header}${IMPORT_Z}${allImports}\n\n${allExports}\n${bag}${table}`, 'utf8');
const quoted = (list) => list.map((n) => JSON.stringify(n));
writeFileSync(
	join(dirname(file), 'impersonation-refused.ts'),
	`/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with \`npm run openapi:codegen\`.
 *
 * The operations of leadkart-go/api/openapi.yaml by name, and those it marks \`x-impersonation-refused\`.
 * Written by scripts/split-contract.mjs.
 */
export type Operation = ${quoted(operations).join(' | ')};
export const IMPERSONATION_REFUSED: ReadonlySet<Operation> = new Set<Operation>([${quoted(refused).join(', ')}]);
`,
	'utf8'
);
const unreached = decls.filter((d) => reachedBy.get(d.name).size === 0).length;
const counts = order.map((m) => `${m} ${tags.get(m).length}`).join(', ');
console.log(
	`[split-contract] ${decls.length} schema modules (${unreached} no operation reaches); tag modules: ${counts}`
);
