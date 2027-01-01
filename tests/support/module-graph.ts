/**
 * The module graph of the source tree, parsed (never pattern-matched), for the contract tests that pin what a module
 * loads: what a page reaches decides which chunk its bytes land in (`scripts/size/areas.mjs`). One reader of the import
 * grammar, so no gate pins a spelling instead of the property:
 *
 *   importsOf(source, file)  every import a module makes: static, side-effect, `export … from`, dynamic `import()`
 *                            (in a Svelte component's markup too), each with the value names it takes
 *   exportsOf(source, file)  the value names a module exports
 *   resolveSpec(from, spec)  the file a relative, `#lib/` or `$lib/` specifier names (a package: undefined)
 *   createModuleGraph()      the above over the real tree (or a fixture map), with `pathTo`: the chain of imports by
 *                            which one module loads another, following every import but a type-only one
 *
 * TypeScript modules parse with the TypeScript compiler, Svelte components with Svelte's own parser.
 */
import { readFileSync, statSync } from 'node:fs';
import { posix } from 'node:path';
import { parse as parseSvelte } from 'svelte/compiler';
import * as ts from 'typescript/ast';
import { parseTs } from '../../scripts/arch/lib/parse-ts.mjs';

/** One name an import takes: `imported` is `default`, `*` (a namespace, a star re-export, a dynamic import) or a name. */
export interface Binding {
	imported: string;
	local: string;
}

export interface ModuleImport {
	spec: string;
	/** `import` (static or side-effect), `export` (`export … from`) or `dynamic` (`import()`). */
	kind: 'import' | 'export' | 'dynamic';
	/** `import type` / `export type`: erased, so it loads nothing. */
	typeOnly: boolean;
	/** The value names taken (a side-effect import takes none; a type specifier is left out). */
	bindings: Binding[];
}

const ALL: Binding = { imported: '*', local: '*' };

function importsOfTs(source: string, file: string): ModuleImport[] {
	const found: ModuleImport[] = [];
	const sf = parseTs(file, source, ts.ScriptKind.TS);
	const visit = (node: ts.Node): void => {
		if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
			const clause = node.importClause;
			const bindings: Binding[] = [];
			if (clause?.name) bindings.push({ imported: 'default', local: clause.name.text });
			const named = clause?.namedBindings;
			if (named && ts.isNamespaceImport(named))
				bindings.push({ imported: '*', local: named.name.text });
			if (named && ts.isNamedImports(named))
				for (const el of named.elements)
					if (!el.isTypeOnly)
						bindings.push({ imported: (el.propertyName ?? el.name).text, local: el.name.text });
			found.push({
				spec: node.moduleSpecifier.text,
				kind: 'import',
				typeOnly: clause?.phaseModifier === ts.SyntaxKind.TypeKeyword,
				bindings
			});
		} else if (
			ts.isExportDeclaration(node) &&
			node.moduleSpecifier &&
			ts.isStringLiteral(node.moduleSpecifier)
		) {
			const clause = node.exportClause;
			const bindings: Binding[] = [];
			if (!clause) bindings.push(ALL);
			else if (ts.isNamespaceExport(clause))
				bindings.push({ imported: '*', local: clause.name.text });
			else
				for (const el of clause.elements)
					if (!el.isTypeOnly)
						bindings.push({ imported: (el.propertyName ?? el.name).text, local: el.name.text });
			found.push({
				spec: node.moduleSpecifier.text,
				kind: 'export',
				typeOnly: node.isTypeOnly,
				bindings
			});
		} else if (
			ts.isCallExpression(node) &&
			node.expression.kind === ts.SyntaxKind.ImportKeyword &&
			node.arguments[0] &&
			ts.isStringLiteralLikeNode(node.arguments[0])
		) {
			found.push({
				spec: node.arguments[0].text,
				kind: 'dynamic',
				typeOnly: false,
				bindings: [ALL]
			});
		}
		node.forEachChild(visit);
	};
	visit(sf);
	return found;
}

/** An ESTree node of Svelte's parser, as far as this reads it. */
interface EsNode {
	type: string;
	start: number;
	[key: string]: unknown;
}
const isNode = (v: unknown): v is EsNode =>
	typeof v === 'object' && v !== null && typeof (v as EsNode).type === 'string';
const nameOf = (n: unknown) => {
	const node = n as { name?: string; value?: string };
	return String(node.name ?? node.value);
};

function importOfEs(node: EsNode): ModuleImport | undefined {
	const source = node.source as { value?: unknown } | null | undefined;
	if (typeof source?.value !== 'string') return undefined;
	const spec = source.value;
	const specifiers = (node.specifiers ?? []) as EsNode[];
	if (node.type === 'ImportDeclaration') {
		const bindings = specifiers
			.filter((s) => s.importKind !== 'type')
			.map((s) => ({
				imported:
					s.type === 'ImportDefaultSpecifier'
						? 'default'
						: s.type === 'ImportNamespaceSpecifier'
							? '*'
							: nameOf(s.imported),
				local: nameOf(s.local)
			}));
		return { spec, kind: 'import', typeOnly: node.importKind === 'type', bindings };
	}
	if (node.type === 'ExportNamedDeclaration') {
		const bindings = specifiers
			.filter((s) => s.exportKind !== 'type')
			.map((s) => ({ imported: nameOf(s.local), local: nameOf(s.exported) }));
		return { spec, kind: 'export', typeOnly: node.exportKind === 'type', bindings };
	}
	if (node.type === 'ExportAllDeclaration') {
		const bindings = [node.exported ? { imported: '*', local: nameOf(node.exported) } : ALL];
		return { spec, kind: 'export', typeOnly: node.exportKind === 'type', bindings };
	}
	if (node.type === 'ImportExpression')
		return { spec, kind: 'dynamic', typeOnly: false, bindings: [ALL] };
	return undefined;
}

function importsOfSvelte(source: string): ModuleImport[] {
	const found: { at: number; imp: ModuleImport }[] = [];
	const seen = new Set<object>();
	const visit = (value: unknown): void => {
		if (typeof value !== 'object' || value === null || seen.has(value)) return;
		seen.add(value);
		if (isNode(value)) {
			const imp = importOfEs(value);
			if (imp) found.push({ at: value.start, imp });
		}
		for (const child of Object.values(value)) visit(child);
	};
	visit(parseSvelte(source, { modern: true }));
	return found.sort((a, b) => a.at - b.at).map(({ imp }) => imp);
}

/** Every import `source` makes, in source order (`file` picks the parser: a `.svelte` file is a component). */
export function importsOf(source: string, file: string): ModuleImport[] {
	return file.endsWith('.svelte') ? importsOfSvelte(source) : importsOfTs(source, file);
}

/** The value names a TypeScript module exports (declarations, `export { … }`, `export … from`), not its types. */
export function exportsOf(source: string, file: string): Set<string> {
	const names = new Set<string>();
	const sf = parseTs(file, source, ts.ScriptKind.TS);
	for (const st of sf.statements) {
		if (ts.isExportDeclaration(st)) {
			if (st.isTypeOnly) continue;
			const clause = st.exportClause;
			if (clause && ts.isNamespaceExport(clause)) names.add(clause.name.text);
			else if (clause)
				for (const el of clause.elements) if (!el.isTypeOnly) names.add(el.name.text);
			continue;
		}
		if (ts.isExportAssignment(st)) {
			names.add('default');
			continue;
		}
		const exported = (st as { modifiers?: ts.NodeArray<ts.ModifierLike> }).modifiers?.some(
			(m) => m.kind === ts.SyntaxKind.ExportKeyword
		);
		if (!exported) continue;
		if (ts.isVariableStatement(st))
			for (const d of st.declarationList.declarations) {
				if (ts.isIdentifier(d.name)) names.add(d.name.text);
			}
		else if ((ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st)) && st.name)
			names.add(st.name.text);
		else if (ts.isEnumDeclaration(st)) names.add(st.name.text);
	}
	return names;
}

const EXTENSIONS = ['', '.ts', '.js', '.svelte.ts', '.svelte.js', '/index.ts', '/index.js'];

/** The file a relative, `#lib/` or `$lib/` specifier names, as the bundler resolves it; a package is undefined. */
export function resolveSpec(
	from: string,
	spec: string,
	isFile: (file: string) => boolean
): string | undefined {
	const path = spec.replace(/\?.*$/, '');
	let base: string;
	if (path.startsWith('#lib/')) base = `src/lib/${path.slice('#lib/'.length)}`;
	else if (path.startsWith('$lib/')) base = `src/lib/${path.slice('$lib/'.length)}`;
	else if (path === '.' || path === '..' || path.startsWith('./') || path.startsWith('../'))
		base = posix.join(posix.dirname(from), path);
	else return undefined;
	base = base.replace(/\/$/, '');
	return EXTENSIONS.map((ext) => `${base}${ext}`).find(isFile);
}

export interface ModuleEdge extends ModuleImport {
	/** The file the import names, or undefined for a package or a virtual module. */
	target: string | undefined;
}

export interface ModuleGraph {
	/** The source of `file` (repo-relative, `/`-separated), or undefined when there is none. */
	read(file: string): string | undefined;
	/** Every import `file` makes, resolved. */
	edges(file: string): ModuleEdge[];
	/**
	 * The chain of files by which `from` loads a module `to` accepts (through every import but a type-only one:
	 * static, side-effect, re-export, dynamic), or undefined when it loads none.
	 */
	pathTo(from: string, to: (file: string) => boolean): string[] | undefined;
}

/** The graph over `files` (repo-relative path → source), or over the real tree from the working directory. */
export function createModuleGraph(files?: Readonly<Record<string, string>>): ModuleGraph {
	const isFile = files
		? (f: string) => Object.hasOwn(files, f)
		: (f: string) => statSync(f, { throwIfNoEntry: false })?.isFile() ?? false;
	const read = (f: string) => (files ? files[f] : isFile(f) ? readFileSync(f, 'utf8') : undefined);
	const cache = new Map<string, ModuleEdge[]>();
	const edges = (file: string): ModuleEdge[] => {
		let found = cache.get(file);
		if (!found) {
			const source = read(file);
			found =
				source === undefined
					? []
					: importsOf(source, file).map((imp) => ({
							...imp,
							target: resolveSpec(file, imp.spec, isFile)
						}));
			cache.set(file, found);
		}
		return found;
	};
	const pathTo = (from: string, to: (file: string) => boolean) => {
		const parent = new Map<string, string | null>([[from, null]]);
		const queue = [from];
		for (let file = queue.shift(); file !== undefined; file = queue.shift()) {
			if (file !== from && to(file)) {
				const chain: string[] = [];
				for (let f: string | null | undefined = file; f; f = parent.get(f)) chain.unshift(f);
				return chain;
			}
			for (const { target, typeOnly } of edges(file)) {
				if (typeOnly || target === undefined || parent.has(target)) continue;
				parent.set(target, file);
				queue.push(target);
			}
		}
		return undefined;
	};
	return { read, edges, pathTo };
}
