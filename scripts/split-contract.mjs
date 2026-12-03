/**
 * Splits the stripped openapi-zod-client output into one module per schema, so a page loads only the schemas it reads
 * (owner, 2026-12-04: the shared diet). A bundler places a whole module in one chunk, so a module of many schemas put
 * all of them wherever any one was read: the one ~330-schema module sat in the chunk every app loads, and a module per
 * tag still put Purchase's whole contract on Home for its one summary.
 *
 *   src/lib/api/generated/contract/schema/<Name>.ts  one schema, importing the schemas it names
 *   src/lib/api/generated/contract/<tag>.ts          re-exports every schema the tag's operations reach (by $ref,
 *                                                    transitively, or by name in the endpoints table): a feature
 *                                                    imports its operations' contract here. It declares nothing, so
 *                                                    a reader loads only the schemas it names.
 *   src/lib/api/generated/contract/common.ts         re-exports the schemas two or more tags reach, or none does
 *   src/lib/api/generated/openapi-zod.ts             every schema again, the `schemas` bag and the `endpoints`
 *                                                    table: the whole contract, for tests and tools
 *
 * A tag's module name is the tag in lower case (`Platform` and `platform` are one module: a case-insensitive file
 * system cannot hold both; two schema names that differ only in case fail for the same reason). The output is
 * deterministic (the generator's order, imports sorted) and `contract/` is rewritten whole, so `openapi:check` sees an
 * added, changed or removed module.
 *
 *   node scripts/split-contract.mjs <stripped openapi-zod.ts> <openapi.yaml>
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { argv } from 'node:process';
import { parse } from 'yaml';

const [file, specFile] = argv.slice(2);
if (!file || !specFile) {
	console.error('Usage: node scripts/split-contract.mjs <openapi-zod.ts> <openapi.yaml>');
	process.exit(1);
}
const CONTRACT_DIR = join(dirname(file), 'contract');
const COMMON = 'common';
const SCHEMA_DIR = 'schema';
const METHODS = new Set(['get', 'post', 'put', 'patch', 'delete']);

function fail(message) {
	console.error(`[split-contract] ${message}`);
	process.exit(1);
}

/** `start` up to (not including) the first `marker` after it; fails when the generator's shape changed. */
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

/** The schema names `code` mentions, string and template literal contents left out. */
function mentioned(code) {
	const bare = code
		.replace(/`(?:[^`\\]|\\.)*`/g, '``')
		.replace(/"(?:[^"\\]|\\.)*"/g, '""')
		.replace(/'(?:[^'\\]|\\.)*'/g, "''");
	return new Set(
		[...bare.matchAll(/\b[A-Za-z_]\w*\b/g)].map((m) => m[0]).filter((n) => names.has(n))
	);
}
const deps = new Map(
	decls.map(({ name, source }) => [name, [...mentioned(source.slice(source.indexOf('=')))]])
);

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
		tagOf.set(key, String(tags[0]).toLowerCase());
		refsByOp.set(
			key,
			[...refsOf(op), ...refsOf(ops.parameters ?? [])].filter((n) => names.has(n))
		);
	}
}
if (tagOf.size === 0) fail('the spec has no operations');

// the tags that reach each schema: an operation's own schemas, then what they name
const reachedBy = new Map([...names].map((n) => [n, new Set()]));
const entryStarts = [...table.matchAll(/\n\t\{\n\t\tmethod: "(\w+)",\n\t\tpath: "([^"]+)",/g)];
if (entryStarts.length !== tagOf.size) {
	fail(`the endpoints table has ${entryStarts.length} operations, the spec ${tagOf.size}`);
}
entryStarts.forEach((m, i) => {
	const key = `${m[1]} ${m[2]}`;
	const tag = tagOf.get(key);
	if (!tag) fail(`no tag for ${key}`);
	const entry = table.slice(m.index, entryStarts[i + 1]?.index ?? table.length);
	const stack = [...mentioned(entry), ...refsByOp.get(key)];
	while (stack.length) {
		const n = stack.pop();
		if (reachedBy.get(n).has(tag)) continue;
		reachedBy.get(n).add(tag);
		stack.push(...deps.get(n));
	}
});
// a tag's module lists every schema its operations reach; `common`, those two or more tags reach or none does
const tags = new Map([[COMMON, []]]);
for (const d of decls) {
	const reached = reachedBy.get(d.name);
	for (const tag of reached.size === 1 ? reached : [...reached, COMMON]) {
		if (!tags.has(tag)) tags.set(tag, []);
		tags.get(tag).push(d.name);
	}
}
const order = [COMMON, ...[...tags.keys()].filter((m) => m !== COMMON).sort()];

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
	const what =
		tag === COMMON
			? 'The schemas two or more tags reach, and those no operation reaches.'
			: `Every schema the \`${tag}\` operations of leadkart-go/api/openapi.yaml reach: a feature imports its contract here.`;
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
const counts = order.map((m) => `${m} ${tags.get(m).length}`).join(', ');
console.log(`[split-contract] ${decls.length} schema modules; tag modules: ${counts}`);
