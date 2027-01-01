/**
 * One list-key namespace (W3 lists plan 2 Task 5, Go plan 1 Task 6): every web `ListConfig.key` is a key of Go's list
 * registry, read from the generated contract: an operation's `x-list-key`, or the document's `x-web-only-lists`. A key
 * Go does not know would save views and exports under a list nobody reads; two lists under one key would share them.
 *
 * The keys are read from the TypeScript syntax tree, not a regex: a list config is an object literal with `key`,
 * `fields`, `url` and `sort` (however it is declared: annotated, `satisfies`, `as`, returned by a factory), and its
 * `key` is a string or a `const` of one, followed through the module's own consts and its imports. The `key` of a
 * `FilterBarField` (no `url`, no `sort`) is never a list key.
 */
import { existsSync, globSync, readFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import * as ts from 'typescript/ast';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { parseTs } from '../../../scripts/arch/lib/parse-ts.mjs';

type Doc = {
	'x-web-only-lists'?: unknown;
	paths?: Record<string, Record<string, { 'x-list-key'?: unknown }>>;
};

/** Every list key the OpenAPI document declares. */
export function registryKeys(doc: Doc): Set<string> {
	const keys = new Set<string>();
	for (const k of Array.isArray(doc['x-web-only-lists']) ? doc['x-web-only-lists'] : []) {
		if (typeof k === 'string') keys.add(k);
	}
	for (const item of Object.values(doc.paths ?? {})) {
		for (const op of Object.values(item ?? {})) {
			const k = op?.['x-list-key'];
			if (typeof k === 'string') keys.add(k);
		}
	}
	return keys;
}

/** A source by its repo path (`src/lib/...`), or undefined when there is none. */
export type ReadSource = (path: string) => string | undefined;

const readRepo: ReadSource = (path) => (existsSync(path) ? readFileSync(path, 'utf8') : undefined);

const posix = (path: string): string => normalize(path).replaceAll('\\', '/');

/** The file an import names: `#lib/x` is `src/lib/x`, a relative path is beside the importer; `.ts` when it has none. */
function resolveImport(specifier: string, from: string, read: ReadSource): string | undefined {
	const base = specifier.startsWith('#lib/')
		? `src/lib/${specifier.slice('#lib/'.length)}`
		: specifier.startsWith('.')
			? posix(join(dirname(from), specifier))
			: undefined;
	if (base === undefined) return undefined;
	return [base, `${base}.ts`, `${base}/index.ts`].find((p) => read(p) !== undefined);
}

function sourceOf(path: string, read: ReadSource): ts.SourceFile | undefined {
	const text = read(path);
	return text === undefined ? undefined : parseTs(path, text);
}

function unwrap(expr: ts.Expression): ts.Expression {
	let e = expr;
	while (
		ts.isParenthesizedExpression(e) ||
		ts.isAsExpression(e) ||
		ts.isSatisfiesExpression(e) ||
		ts.isTypeAssertion(e)
	) {
		e = e.expression;
	}
	return e;
}

/** The string an expression is: a literal, or a `const` of one (in its module or imported), else undefined. */
function stringOf(
	expr: ts.Expression,
	file: string,
	read: ReadSource,
	seen: Set<string>
): string | undefined {
	const e = unwrap(expr);
	if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) return e.text;
	if (ts.isIdentifier(e)) return constOf(e.text, file, read, seen);
	return undefined;
}

/** The string value of the `const` named `name` in `file`, following imports and re-exports. */
function constOf(
	name: string,
	file: string,
	read: ReadSource,
	seen: Set<string>
): string | undefined {
	const at = `${file}#${name}`;
	if (seen.has(at)) return undefined;
	seen.add(at);
	const sf = sourceOf(file, read);
	if (!sf) return undefined;
	for (const st of sf.statements) {
		if (ts.isVariableStatement(st) && st.declarationList.flags & ts.NodeFlags.Const) {
			for (const d of st.declarationList.declarations) {
				if (ts.isIdentifier(d.name) && d.name.text === name && d.initializer) {
					return stringOf(d.initializer, file, read, seen);
				}
			}
		}
		const named =
			ts.isImportDeclaration(st) && st.importClause?.namedBindings
				? st.importClause.namedBindings
				: ts.isExportDeclaration(st)
					? st.exportClause
					: undefined;
		if (!named || !(ts.isNamedImports(named) || ts.isNamedExports(named))) continue;
		for (const el of named.elements) {
			if (el.name.text !== name) continue;
			const spec = (st as ts.ImportDeclaration | ts.ExportDeclaration).moduleSpecifier;
			const target =
				spec && ts.isStringLiteral(spec) ? resolveImport(spec.text, file, read) : undefined;
			return target ? constOf(el.propertyName?.text ?? name, target, read, seen) : undefined;
		}
	}
	return undefined;
}

const LIST_CONFIG_PROPS = ['key', 'fields', 'url', 'sort'] as const;

/** One list config found in a file: its key, or `null` when the key is no string the tree can read. */
export interface FoundKey {
	file: string;
	key: string | null;
}

/**
 * The `key` of every list config object literal in `file` (one with `key`, `fields`, `url` and `sort`), wherever it
 * stands; a nested `FilterBarField` (no `url`, no `sort`) is not one.
 */
export function listConfigKeys(file: string, read: ReadSource = readRepo): FoundKey[] {
	const sf = sourceOf(file, read);
	if (!sf) return [];
	const found: FoundKey[] = [];
	const visit = (node: ts.Node): void => {
		if (ts.isObjectLiteralExpression(node)) {
			const props = new Map<string, ts.ObjectLiteralElementLike>();
			for (const p of node.properties) {
				const { name } = p as { name?: ts.PropertyName };
				if (name && (ts.isIdentifier(name) || ts.isStringLiteral(name))) props.set(name.text, p);
			}
			if (LIST_CONFIG_PROPS.every((k) => props.has(k))) {
				const keyProp = props.get('key')!;
				const key = ts.isPropertyAssignment(keyProp)
					? stringOf(keyProp.initializer, file, read, new Set())
					: ts.isShorthandPropertyAssignment(keyProp)
						? constOf((keyProp.name as ts.Identifier).text, file, read, new Set())
						: undefined;
				found.push({ file, key: key ?? null });
			}
		}
		node.forEachChild(visit);
	};
	visit(sf);
	return found;
}

/** The keys two or more configs declare. */
export function duplicateKeys(found: FoundKey[]): string[] {
	const counts = new Map<string, number>();
	for (const { key } of found) if (key !== null) counts.set(key, (counts.get(key) ?? 0) + 1);
	return [...counts].filter(([, n]) => n > 1).map(([key]) => key);
}

describe('every ListConfig key is a key of the generated list registry', () => {
	const doc = parse(readFileSync('src/lib/api/generated/openapi.yaml', 'utf8')) as Doc;
	const known = registryKeys(doc);
	const configs = globSync('src/lib/features/**/list-config.ts').map(posix);
	const found = configs.flatMap((file) => listConfigKeys(file));

	if (configs.length === 0) {
		it('no feature declares a list config yet (the rollouts are W3 plans 4 and 6): zero keys, nothing to check', () => {
			expect(found).toEqual([]);
		});
	} else {
		it.each(found.map((f, i) => [`${f.file} #${i + 1}`, f] as const))('%s', (_name, f) => {
			expect(f.key, `${f.file}: a list key is a string or a const of one`).not.toBeNull();
			expect(known, `${f.file}: ${f.key} is not in Go's list registry`).toContain(f.key);
		});

		it('no two lists share a key', () => {
			expect(duplicateKeys(found)).toEqual([]);
		});
	}
});

describe('the list-key reader (self-test)', () => {
	const files: Record<string, string> = {
		'src/lib/features/leads/filter-fields.ts': "export const LEAD_LIST_KEY = 'crm.leads';\n",
		'src/lib/features/leads/keys.ts': "export { LEAD_LIST_KEY } from './filter-fields';\n",
		'src/lib/features/leads/list-config.ts': [
			"import { LEAD_LIST_KEY } from '#lib/features/leads/filter-fields.ts';",
			'export const LEADS_LIST: ListConfig<U> = {',
			'\tkey: LEAD_LIST_KEY,',
			"\tfields: [{ key: 'stage', label: 'Stage', type: 'multi-select' }],",
			'\turl: URL,',
			'\taccept: {},',
			'\tsort: SORT',
			'};'
		].join('\n'),
		'src/lib/features/orders/list-config.ts': [
			"const KEY = 'orders.orders';",
			'export const ORDERS = { key: KEY, fields: [], url: U, accept: {}, sort: S } satisfies ListConfig<U>;',
			"export const QUOTES = { key: 'orders.quotations', fields: [], url: U, accept: {}, sort: S } as ListConfig<U>;",
			"export function payments() { return { key: 'receivables.payments', fields: [], url: U, accept: {}, sort: S }; }"
		].join('\n'),
		'src/lib/features/stock/list-config.ts': [
			"import { LEAD_LIST_KEY as KEY } from './../leads/keys';",
			'export const STOCK = { key: KEY, fields: [], url: U, accept: {}, sort: S };',
			'export const BAD = { key: keyOf(), fields: [], url: U, accept: {}, sort: S };'
		].join('\n')
	};
	const read: ReadSource = (path) => files[path];

	it('follows a const of the module and an imported one; a nested field key is no list key', () => {
		expect(listConfigKeys('src/lib/features/leads/list-config.ts', read)).toEqual([
			{ file: 'src/lib/features/leads/list-config.ts', key: 'crm.leads' }
		]);
	});

	it('reads a config however it is declared: satisfies, as, a factory', () => {
		expect(
			listConfigKeys('src/lib/features/orders/list-config.ts', read).map((f) => f.key)
		).toEqual(['orders.orders', 'orders.quotations', 'receivables.payments']);
	});

	it('follows a renamed import through a re-export; a key it cannot read is null, never skipped', () => {
		expect(listConfigKeys('src/lib/features/stock/list-config.ts', read).map((f) => f.key)).toEqual(
			['crm.leads', null]
		);
	});

	it('a key two lists declare fails', () => {
		const found = [
			...listConfigKeys('src/lib/features/leads/list-config.ts', read),
			...listConfigKeys('src/lib/features/stock/list-config.ts', read)
		];
		expect(duplicateKeys(found)).toEqual(['crm.leads']);
		expect(duplicateKeys(listConfigKeys('src/lib/features/orders/list-config.ts', read))).toEqual(
			[]
		);
	});

	it('reads the registry from operations and the web-only list', () => {
		const fixture: Doc = {
			'x-web-only-lists': ['targets.targets', 'notifications.inbox'],
			paths: {
				'/crm/leads': { get: { 'x-list-key': 'crm.leads' } },
				'/crm/leads/{id}': { get: {} }
			}
		};
		expect([...registryKeys(fixture)].sort()).toEqual([
			'crm.leads',
			'notifications.inbox',
			'targets.targets'
		]);
	});
});
