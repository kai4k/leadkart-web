/**
 * Writes the Zod side of the contract beside an OpenAPI spec:
 *
 *   contract/schema/<Name>.ts  one component schema, importing the schemas it names
 *   contract/<tag>.ts          re-exports every schema the tag's operations reach: a feature imports its contract here,
 *                              and only here (eslint CONTRACT_PATTERNS)
 *   openapi-zod.ts             every schema again and the `endpoints` table: the whole contract, for tests and tools
 *   impersonation-refused.ts   every operation by name, and those Go refuses an impersonation session
 *
 * One module per schema, so a page loads only the schemas it reads (a bundler places a whole module in one chunk).
 * Every Zod call chain is marked pure, nested ones too: one unmarked call deep in an unused schema keeps it, and all it
 * names, in the bundle. The output is deterministic and `contract/` is rewritten whole.
 *
 *   node scripts/openapi/generate-zod.mjs <openapi.yaml>
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { argv } from 'node:process';
import { parse } from 'yaml';

const METHODS = new Set(['get', 'post', 'put', 'patch', 'delete']);
const SCHEMA_DIR = 'schema';
const IMPORT_Z = 'import { z } from "zod";';
const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;

function fail(message) {
	console.error(`[generate-zod] ${message}`);
	process.exit(1);
}

const [specFile] = argv.slice(2);
if (!specFile) fail('usage: node scripts/openapi/generate-zod.mjs <openapi.yaml>');
const OUT = dirname(specFile);
const spec = parse(readFileSync(specFile, 'utf8'));
const components = spec.components?.schemas ?? {};

const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const follow = (ref) =>
	ref
		.slice(2)
		.split('/')
		.reduce((o, k) => o?.[k], spec) ?? fail(`${ref} names nothing`);
const resolve = (node) => (node?.$ref ? resolve(follow(node.$ref)) : node);

function schemaName(ref) {
	const name = /^#\/components\/schemas\/([^/]+)$/.exec(ref)?.[1];
	if (!name || !(name in components)) fail(`${ref} is not a component schema`);
	return name;
}

/** A finished expression: a call chain gets one mark, before its start; a bare schema name needs none. */
const pure = (expr) => (expr.includes('(') ? `/*#__PURE__*/ ${expr}` : expr);
const literal = (v) => `z.literal(${JSON.stringify(v)})`;
const union = (list) => `z.union([${list.map(pure).join(', ')}])`;

/** The Zod expression of a schema's type, before its validations; `uses` collects the schema names it refers to. */
function code(schema, uses) {
	if (schema.$ref) {
		const name = schemaName(schema.$ref);
		uses.add(name);
		return name;
	}
	if (schema.discriminator) fail('discriminator is not supported');
	const { type } = schema;
	if (Array.isArray(type)) {
		if (type.length === 1) return code({ ...schema, type: type[0] }, uses);
		return union(type.map((t) => code({ ...schema, type: t }, uses)));
	}
	if (type === 'null') return 'z.null()';
	const oneOf = schema.oneOf ?? schema.anyOf;
	if (oneOf) {
		const members = oneOf.map((s) => code(s, uses));
		return members.length === 1 ? members[0] : union(members);
	}
	if (schema.allOf) {
		if (schema.allOf.some((s) => s.required && !s.$ref && !s.properties && !s.type))
			fail('an allOf member of `required` only is not supported');
		const [first, ...rest] = schema.allOf.map((s) => code(s, uses));
		return first + rest.map((s) => `.and(${pure(s)})`).join('');
	}
	if (['string', 'number', 'integer', 'boolean'].includes(type)) {
		const values = schema.enum;
		if (values) {
			if (type !== 'string' && values.some((v) => typeof v === 'string')) return 'z.never()';
			if (values.length === 1) return literal(values[0]);
			// null is the `nullable` wrapper's business: z.enum holds strings only
			if (type === 'string')
				return `z.enum([${values
					.filter((v) => v !== null)
					.map((v) => JSON.stringify(v))
					.join(', ')}])`;
			return union(values.map(literal));
		}
		if (type === 'number' || type === 'integer') return 'z.number()';
		if (type === 'boolean') return 'z.boolean()';
		return schema.format === 'binary' ? 'z.instanceof(File)' : 'z.string()';
	}
	if (type === 'array')
		return `z.array(${schema.items ? pure(value(schema.items, schema.items, true, uses)) : pure('z.any()')})`;
	if (type === 'object' || schema.properties || schema.additionalProperties) {
		const extra = schema.additionalProperties;
		if (extra && typeof extra === 'object' && Object.keys(extra).length)
			return `z.record(${pure('z.string()')}, ${pure(value(extra, extra, true, uses))})`;
		// with nothing required, every property is optional by `.partial()`, not one by one
		const partial = !schema.required?.length;
		const props = Object.entries(schema.properties ?? {}).map(([key, prop]) => {
			const required = partial || schema.required.includes(key);
			const name = IDENTIFIER.test(key) ? key : JSON.stringify(key);
			return `${name}: ${pure(value(prop, resolve(prop), required, uses))}`;
		});
		return `z.object({ ${props.join(', ')} })${partial ? '.partial()' : ''}${extra === false ? '' : '.passthrough()'}`;
	}
	if (type === undefined) return 'z.unknown()';
	return fail(`unsupported schema type ${JSON.stringify(type)}`);
}

/** The validations, presence and default that `schema` adds to its expression. */
function chain(schema, required) {
	let out = '';
	const add = (call, v) => v !== undefined && (out += `.${call}(${v})`);
	const { type, format, pattern } = schema;
	if (['exclusiveMinimum', 'exclusiveMaximum', 'multipleOf'].some((k) => k in schema))
		fail('exclusiveMinimum, exclusiveMaximum and multipleOf are not supported');
	if (type === 'string') {
		if (!schema.enum) {
			add('min', schema.minLength);
			add('max', schema.maxLength);
		}
		if (pattern) {
			const source = pattern.replace(/^\/(.*)\/$/s, '$1');
			add('regex', String(new RegExp(source, /\\[up]/.test(source) ? 'u' : '')));
		}
		if (format === 'email') out += '.email()';
		else if (format === 'hostname' || format === 'uri') out += '.url()';
		else if (format === 'uuid') out += '.uuid()';
		else if (format === 'date-time') out += '.datetime({ offset: true })';
	} else if ((type === 'number' || type === 'integer') && !schema.enum) {
		if (type === 'integer') out += '.int()';
		add('gte', schema.minimum);
		add('lte', schema.maximum);
	} else if (type === 'array') {
		add('min', schema.minItems || undefined);
		add('max', schema.maxItems || undefined);
	}
	if (schema.nullable) out += required ? '.nullable()' : '.nullish()';
	else if (!required) out += '.optional()';
	add('default', JSON.stringify(schema.default));
	return out;
}

/** A schema where it is used: its expression and what `rules` (the schema, or what it refers to) adds. */
function value(schema, rules, required, uses) {
	return code(schema, uses) + chain(rules, required);
}

// every component schema, each after the schemas it names
const decls = new Map();
const visiting = new Set();
function declare(name) {
	if (decls.has(name)) return;
	if (!IDENTIFIER.test(name) || name === 'z') fail(`schema ${name} is not a usable name`);
	if (visiting.has(name)) fail(`schema ${name} refers to itself`);
	visiting.add(name);
	const uses = new Set();
	const expr = code(components[name], uses);
	uses.forEach(declare);
	decls.set(name, {
		uses: [...uses].sort(byCode),
		source: `export const ${name} = ${pure(expr)};`
	});
}
Object.keys(components).forEach(declare);

const byFile = new Map();
for (const name of decls.keys()) {
	const clash = byFile.get(name.toLowerCase());
	if (clash)
		fail(`${clash} and ${name} differ only in case: a case-insensitive file system holds one file`);
	byFile.set(name.toLowerCase(), name);
}

/** A tag as a module name: kebab case (`Permission Requests` -> `permission-requests`). */
function moduleOf(tag) {
	const name = String(tag)
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
	if (!name) fail(`tag ${JSON.stringify(tag)} makes no module name`);
	if (name === SCHEMA_DIR)
		fail(`tag ${JSON.stringify(tag)} would collide with contract/${SCHEMA_DIR}/`);
	return name;
}

/** The component schemas `node` names by `$ref`, through referenced responses, bodies and parameters. */
function refsOf(node, found = new Set()) {
	if (Array.isArray(node)) node.forEach((n) => refsOf(n, found));
	else if (node && typeof node === 'object') {
		if (node.$ref?.startsWith('#/components/schemas/')) found.add(schemaName(node.$ref));
		else if (node.$ref) refsOf(follow(node.$ref), found);
		for (const [key, v] of Object.entries(node)) if (key !== '$ref') refsOf(v, found);
	}
	return found;
}

/** The main response: the first 2xx that is JSON with a schema, or that has no JSON body (`z.void()`). */
function response(operation, uses) {
	for (const [status, ref] of Object.entries(operation.responses ?? {})) {
		if (!/^2\d\d$/.test(status)) continue;
		const json = resolve(ref).content?.['application/json'];
		if (!json) break;
		if (json.schema) return pure(value(json.schema, resolve(json.schema), true, uses));
	}
	return pure('z.void()');
}

const endpoints = [];
const reachedBy = new Map();
const operations = [];
const refused = [];
for (const [path, item] of Object.entries(spec.paths ?? {})) {
	for (const [method, op] of Object.entries(item)) {
		if (!METHODS.has(method)) continue;
		if (path.startsWith('/api/v1/')) {
			const name = `${method.toUpperCase()} ${path.slice('/api'.length)}`;
			operations.push(name);
			if (op['x-impersonation-refused'] === true) refused.push(name);
		}
		if (op.deprecated) continue;
		const tags = op.tags ?? [];
		if (tags.length !== 1)
			fail(`${method} ${path} has ${tags.length} tags; one module per operation needs one`);
		const tag = moduleOf(tags[0]);
		const uses = new Set();
		const url = path.replace(/\{(\w+)\}/g, ':$1');
		endpoints.push({
			url,
			entry: `{ method: "${method}", path: ${JSON.stringify(url)}, response: ${response(op, uses)} },`,
			uses
		});
		const stack = [...uses, ...refsOf([op, item.parameters])];
		while (stack.length) {
			const name = stack.pop();
			if (!reachedBy.has(name)) reachedBy.set(name, new Set());
			if (reachedBy.get(name).has(tag)) continue;
			reachedBy.get(name).add(tag);
			stack.push(...decls.get(name).uses);
		}
	}
}
if (endpoints.length === 0) fail('the spec has no operations');
if (refused.length === 0) fail('the spec marks no operation x-impersonation-refused');
endpoints.sort((a, b) => byCode(a.url, b.url));

const tags = new Map();
for (const name of decls.keys()) {
	for (const tag of reachedBy.get(name) ?? []) {
		if (!tags.has(tag)) tags.set(tag, []);
		tags.get(tag).push(name);
	}
}

const banner = (...lines) =>
	`/**\n * AUTO-GENERATED — do not edit by hand. Regenerate with \`npm run openapi:codegen\`.\n *\n${lines
		.map((l) => ` * ${l}\n`)
		.join('')} * Written by scripts/openapi/generate-zod.mjs.\n */\n`;
const write = (file, text) => writeFileSync(join(OUT, file), text, 'utf8');

rmSync(join(OUT, 'contract'), { recursive: true, force: true });
mkdirSync(join(OUT, 'contract', SCHEMA_DIR), { recursive: true });
for (const [name, { uses, source }] of decls) {
	const imports = uses.map((n) => `import { ${n} } from "./${n}";`);
	if (/\bz\./.test(source)) imports.unshift(IMPORT_Z);
	write(
		`contract/${SCHEMA_DIR}/${name}.ts`,
		`${banner(`The \`${name}\` schema of leadkart-go/api/openapi.yaml.`)}${imports.join('\n')}\n\n${source}\n`
	);
}
for (const tag of [...tags.keys()].sort(byCode)) {
	const what = `Every schema the \`${tag}\` operations of leadkart-go/api/openapi.yaml reach: a feature imports its contract here.`;
	const lines = tags.get(tag).map((n) => `export { ${n} } from "./${SCHEMA_DIR}/${n}";`);
	write(`contract/${tag}.ts`, `${banner(what)}${lines.join('\n')}\n`);
}

const names = [...decls.keys()];
write(
	'openapi-zod.ts',
	`${banner(
		'Zod schemas mirroring leadkart-go/api/openapi.yaml.',
		'Source-of-record per backend ADR 0050.'
	)}${IMPORT_Z}
${names.map((n) => `import { ${n} } from "./contract/${SCHEMA_DIR}/${n}";`).join('\n')}

export { ${names.join(', ')} };

/** One operation in api/openapi.yaml. \`path\` uses \`:param\` segments; \`response\` is the main 2xx schema (z.void() for 204). */
export interface GeneratedEndpoint {
	readonly method: ${[...METHODS].map((m) => `'${m}'`).join(' | ')};
	readonly path: string;
	readonly response: z.ZodType;
}

export const endpoints: readonly GeneratedEndpoint[] = [
${endpoints.map((e) => `\t${e.entry}`).join('\n')}
];
`
);
const quoted = (list) => list.map((n) => JSON.stringify(n));
write(
	'impersonation-refused.ts',
	`${banner('The operations of leadkart-go/api/openapi.yaml by name, and those it marks `x-impersonation-refused`.')}export type Operation = ${quoted(operations).join(' | ')};
export const IMPERSONATION_REFUSED: ReadonlySet<Operation> = new Set<Operation>([${quoted(refused).join(', ')}]);
`
);
console.log(
	`[generate-zod] ${names.length} schema modules (${names.length - reachedBy.size} no operation reaches); ` +
		`${endpoints.length} endpoints; ${tags.size} tag modules`
);
