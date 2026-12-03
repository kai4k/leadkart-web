/**
 * Splits the stripped openapi-zod-client output into one module per OpenAPI tag, so a page loads only the schemas of
 * the operations its feature calls (owner, 2026-12-04: the shared diet). A bundler places a module in one chunk, so
 * the one ~330-schema module put every schema any app reads into the chunk every app loads.
 *
 *   src/lib/api/generated/contract/<tag>.ts  the schemas only that tag's operations reach (by $ref, transitively),
 *                                            and a re-export of every `common` schema they reach: a feature imports
 *                                            the whole of its operations' contract from its tag's module
 *   src/lib/api/generated/contract/common.ts the schemas two or more tags reach, and those no operation reaches
 *   src/lib/api/generated/openapi-zod.ts     every schema again (re-exported), the `schemas` bag and the
 *                                            `endpoints` table: the whole contract, for tests and tools
 *
 * A tag's module name is the tag in lower case (`Platform` and `platform` are one module: a case-insensitive file
 * system cannot hold both). The output is deterministic (declaration order is the generator's, imports sorted) and
 * `contract/` is rewritten whole, so `openapi:check` sees an added, changed or removed module.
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
const ownerOf = (n) => (reachedBy.get(n).size === 1 ? [...reachedBy.get(n)][0] : COMMON);

const modules = new Map([[COMMON, []]]);
for (const d of decls) {
	const owner = ownerOf(d.name);
	if (!modules.has(owner)) modules.set(owner, []);
	modules.get(owner).push(d);
}
const order = [COMMON, ...[...modules.keys()].filter((m) => m !== COMMON).sort()];

const BANNER = (what) => `/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with \`npm run openapi:codegen\`.
 *
 * ${what}
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
`;
const sorted = (set) => [...set].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

rmSync(CONTRACT_DIR, { recursive: true, force: true });
mkdirSync(CONTRACT_DIR, { recursive: true });
for (const mod of order) {
	const own = modules.get(mod);
	const ownNames = new Set(own.map((d) => d.name));
	const fromCommon = new Set();
	const reexported = new Set();
	if (mod !== COMMON) {
		for (const d of own) for (const n of deps.get(d.name)) if (!ownNames.has(n)) fromCommon.add(n);
		// every common schema an operation of this tag reaches: the tag's module is its feature's whole contract
		for (const [n, tags] of reachedBy)
			if (tags.has(mod) && ownerOf(n) === COMMON) reexported.add(n);
	}
	const what =
		mod === COMMON
			? 'The schemas two or more tags reach (and those no operation reaches).'
			: `The schemas of the \`${mod}\` operations of leadkart-go/api/openapi.yaml.`;
	const imports = [];
	if (own.some((d) => /\bz\./.test(d.source))) imports.push(IMPORT_Z.trim());
	const common = sorted(new Set([...fromCommon, ...reexported]));
	if (common.length) imports.push(`import { ${common.join(', ')} } from "./${COMMON}";`);
	const reexport = sorted(reexported);
	const body = [
		BANNER(what) + imports.join('\n'),
		own.map((d) => d.source).join('\n'),
		reexport.length ? `export { ${reexport.join(', ')} };` : ''
	]
		.filter(Boolean)
		.join('\n\n');
	writeFileSync(join(CONTRACT_DIR, `${mod}.ts`), `${body}\n`, 'utf8');
}

// the whole contract again: every schema by name, the bag and the table
const allImports = order
	.filter((mod) => modules.get(mod).length > 0)
	.map(
		(mod) =>
			`import { ${modules
				.get(mod)
				.map((d) => d.name)
				.join(', ')} } from "./contract/${mod}";`
	)
	.join('\n');
// in the generator's order, as before the split (a namespace import lists them in this order)
const allExports = `export { ${decls.map((d) => d.name).join(', ')} };`;
writeFileSync(file, `${header}${IMPORT_Z}${allImports}\n\n${allExports}\n${bag}${table}`, 'utf8');
const counts = order.map((m) => `${m} ${modules.get(m).length}`).join(', ');
console.log(`[split-contract] ${decls.length} schemas into ${order.length} modules: ${counts}`);
