import { existsSync, globSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * CLAUDE.md rule 10: a person, a member (membership) or a platform staff profile never has an identifier in the
 * address bar, and neither does a company. They open as page state beside their list. Business records (a lead, an
 * order, a quotation, a product or batch, a consignment note) may be linked by id. So no route under the people
 * apps takes a path parameter.
 */
const PEOPLE_AREAS = [
	'src/routes/(app)/settings/users',
	'src/routes/(app)/operator/persons',
	'src/routes/(app)/operator/scope/members',
	'src/routes/(app)/operator/tenants'
];

/** The route directories (as `/a/[b]`) under an area that hold a page or a server file. */
export function routeDirs(area: string, files: readonly string[]): string[] {
	return [
		...new Set(
			files
				.map((f) => f.replaceAll('\\', '/'))
				.filter((f) => f.startsWith(`${area}/`) && /\/\+(page|server|layout)[^/]*$/.test(f))
				.map((f) => f.replace(/\/[^/]+$/, ''))
		)
	];
}

/**
 * A list's URL filters (`createUrlFilters`) are query keys in the address bar, so the same rule holds for them: no
 * key whose value is a person, member, staff or company id. A filter on one of those is the page's own state.
 */
const PERSON_KEY =
	/^(assignee|owner|member|membership|person|user|staff|manager|reports_to|responsible|requester|tenant|company)(_ids?)?$|_(membership|person|user|staff|tenant)_ids?$/;

/** A key that holds what someone typed in a search box (a name, a phone, free text), not a pick from a list. */
const FREE_TEXT_KEY = /^(q|search|query|term|text|name|keyword|email|phone)$/;

/** The keys of the schema object every `createUrlFilters(...)` call in `source` declares. */
export function urlFilterKeys(source: string): string[] {
	const keys: string[] = [];
	// a schema declared inline in the call, or as a typed constant the call (and the first screen) reads
	for (const m of source.matchAll(
		/(?:createUrlFilters\s*(?:<[^>]*>)?\s*\(|:\s*UrlFiltersSchema\s*<[^=]*>\s*=)\s*\{/g
	)) {
		// walk the schema object literal, braces balanced, and take its top-level keys
		let depth = 1;
		let i = m.index + m[0].length;
		const start = i;
		while (i < source.length && depth > 0) {
			if (source[i] === '{') depth++;
			else if (source[i] === '}') depth--;
			i++;
		}
		const body = source.slice(start, i - 1);
		let level = 0;
		for (const part of body.split(/(\{|\})/)) {
			if (part === '{') level++;
			else if (part === '}') level--;
			else if (level === 0)
				for (const k of part.matchAll(/(?:^|,)\s*['"]?([a-z_][a-z0-9_]*)['"]?\s*:/gi))
					keys.push(k[1]!);
		}
	}
	return keys;
}

/** The constants declared as a URL filter schema (`NAME: UrlFiltersSchema<…> = {`): the ones the fence reads. */
export function declaredSchemas(source: string): string[] {
	return [
		...source.matchAll(/\b([A-Za-z_$][\w$]*)\s*:\s*UrlFiltersSchema\s*<[^=]*>\s*=\s*\{/g)
	].map((m) => m[1]!);
}

/**
 * The first argument of every `createUrlFilters(…)` or `readUrlFilters(…)` call that is not an object literal (which
 * `urlFilterKeys` reads in place): a bare identifier, or the text of anything else (a member expression, a call, a
 * spread), which the fence cannot read and so refuses (final review M-13).
 */
export function namedSchemaArgs(source: string): string[] {
	// code only: a doc comment may show a call
	const code = source
		.split('\n')
		.filter((line) => !/^\s*(\*|\/\*|\/\/)/.test(line))
		.join('\n');
	const args: string[] = [];
	for (const m of code.matchAll(
		/(?<!function\s+)\b(?:create|read)UrlFilters\s*(?:<[^>(]*>)?\s*\(/g
	)) {
		// the first argument: up to the first top-level comma or the closing parenthesis
		let depth = 0;
		let i = m.index + m[0].length;
		const start = i;
		for (; i < code.length; i++) {
			const c = code[i]!;
			if ('([{'.includes(c)) depth++;
			else if (')]}'.includes(c)) {
				if (depth === 0) break;
				depth--;
			} else if (c === ',' && depth === 0) break;
		}
		const arg = code.slice(start, i).trim();
		// a literal is read in place, unless it spreads another object into itself
		if (!arg.startsWith('{') || arg.includes('...')) args.push(arg);
	}
	return [...args, ...listConfigUrlArgs(code)];
}

/**
 * The `url` schema of every list config (W3 lists: a `ListConfig` constant, or the literal a `createListState` call
 * takes), which `createListState` hands to `createUrlFilters`: it must be a typed constant the fence reads, like a
 * schema handed to `createUrlFilters` itself. A config with no `url` key, or a config the fence cannot open, is refused.
 */
export function listConfigUrlArgs(code: string): string[] {
	const args: string[] = [];
	const opens =
		/(?::\s*ListConfig\s*<[^=]*>\s*=\s*\{|\bcreateListState\s*(?:<[^(]*>)?\s*\(\s*(\{)?)/g;
	for (const m of code.matchAll(opens)) {
		// a config passed by name is read where it is declared (`NAME: ListConfig<…> = {`)
		if (m[0].includes('createListState') && m[1] === undefined) continue;
		args.push(
			topLevelValue(code, m.index + m[0].length, 'url') ?? '<a list config with no url schema>'
		);
	}
	return args;
}

/** The text of `key`'s value among the top-level entries of the object whose body starts at `from`, or null. */
function topLevelValue(code: string, from: number, key: string): string | null {
	const entry = new RegExp(`^\\s*${key}\\s*:`);
	let depth = 0;
	let atEntry = true;
	for (let i = from; i < code.length; i++) {
		const c = code[i]!;
		if (depth === 0 && atEntry) {
			const hit = entry.exec(code.slice(i));
			if (hit) return code.slice(i + hit[0].length, endOfValue(code, i + hit[0].length)).trim();
		}
		atEntry = false;
		if ('([{'.includes(c)) depth++;
		else if (')]}'.includes(c)) {
			if (depth === 0) return null;
			depth--;
		} else if (c === ',' && depth === 0) atEntry = true;
	}
	return null;
}

/** Where the value starting at `from` ends: the first top-level comma or closing bracket. */
function endOfValue(code: string, from: number): number {
	let depth = 0;
	let i = from;
	for (; i < code.length; i++) {
		const c = code[i]!;
		if ('([{'.includes(c)) depth++;
		else if (')]}'.includes(c)) {
			if (depth === 0) break;
			depth--;
		} else if (c === ',' && depth === 0) break;
	}
	return i;
}

const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;

/** The names `source` imports, each with the module it names. */
function importsOf(source: string): Map<string, string> {
	const names = new Map<string, string>();
	for (const m of source.matchAll(/import\s*(?:type\s*)?\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/g))
		for (const part of m[1]!.split(',')) {
			const [imported, local] = part
				.trim()
				.replace(/^type\s+/, '')
				.split(/\s+as\s+/);
			if (imported) names.set((local ?? imported).trim(), m[2]!);
		}
	return names;
}

/** The source an import of `specifier` from `file` reads (`#lib/…` or relative), or null. */
function resolveImport(
	file: string,
	specifier: string,
	read: (path: string) => string | null
): string | null {
	const base = specifier.startsWith('#lib/')
		? join('src/lib', specifier.slice('#lib/'.length))
		: specifier.startsWith('.')
			? join(dirname(file), specifier)
			: null;
	if (base === null) return null;
	for (const path of [base, `${base}.ts`, join(base, 'index.ts')]) {
		const source = /\.(ts|svelte)$/.test(path) ? read(path.replaceAll('\\', '/')) : null;
		if (source !== null) return source;
	}
	return null;
}

/** The repository's own files, as the fence reads them. */
const readSource = (path: string): string | null =>
	existsSync(path) ? readFileSync(path, 'utf8') : null;

/**
 * The schema arguments of `file` the fence cannot read: each must be a typed constant (`declaredSchemas`) declared in
 * that file or imported into it from the file that declares it. Resolved per file, so a name declared elsewhere and
 * merely shared by a local constant is not taken on trust.
 */
export function unreadableSchemaArgs(
	file: string,
	source: string,
	read: (path: string) => string | null
): string[] {
	const imports = importsOf(source);
	const own = new Set(declaredSchemas(source));
	return namedSchemaArgs(source).filter((arg) => {
		if (!IDENTIFIER.test(arg)) return true;
		if (own.has(arg)) return false;
		const from = imports.get(arg);
		const declaring = from === undefined ? null : resolveImport(file, from, read);
		return declaring === null || !declaredSchemas(declaring).includes(arg);
	});
}

describe('no person, member, staff or company id in a route', () => {
	const files = globSync('src/routes/**/*');

	it.each(PEOPLE_AREAS)('%s has no path parameter anywhere under it', (area) => {
		const dirs = routeDirs(area, files);
		expect(dirs.length, `${area} holds a page`).toBeGreaterThan(0);
		expect(dirs.filter((d) => /\[/.test(d.slice(area.length)))).toEqual([]);
	});

	it('no list filter kept in the URL names a person, member, staff or company (RW2-I5)', () => {
		const offenders = globSync('src/lib/**/*.{svelte,ts}').flatMap((file) =>
			urlFilterKeys(readFileSync(file, 'utf8'))
				.filter((key) => PERSON_KEY.test(key))
				.map((key) => `${file.replaceAll('\\', '/')}: ?${key}=`)
		);
		expect(offenders).toEqual([]);
	});

	it('no list keeps its free-text search in the URL (controller ruling, fix wave)', () => {
		// a contact, medicine or customer name typed in a box is personal or business data: in the address bar it
		// lands in history, logs and referrers. The box is page state (`createListSearch`), as Team and Orders keep it.
		const offenders = globSync('src/**/*.{svelte,ts}').flatMap((file) =>
			urlFilterKeys(readFileSync(file, 'utf8'))
				.filter((key) => FREE_TEXT_KEY.test(key))
				.map((key) => `${file.replaceAll('\\', '/')}: ?${key}=`)
		);
		expect(offenders).toEqual([]);
	});

	it('the free-text fence knows a search key from a filter key', () => {
		expect(
			['q', 'search', 'name', 'query', 'term'].filter((k) => FREE_TEXT_KEY.test(k))
		).toHaveLength(5);
		expect(
			['stage', 'status', 'category', 'dosage_form'].filter((k) => FREE_TEXT_KEY.test(k))
		).toEqual([]);
	});

	it('the query fence sees the keys a createUrlFilters call declares', () => {
		const sample = `const f = createUrlFilters<X>(
			{
				q: { type: 'string', label: 'Name' },
				assignee: { type: 'string', label: 'Owner' }
			},
			{ accept }
		);`;
		expect(urlFilterKeys(sample)).toEqual(['q', 'assignee']);
		expect(urlFilterKeys(sample).filter((k) => PERSON_KEY.test(k))).toEqual(['assignee']);
	});

	it('the query fence sees the keys of a schema declared as a constant', () => {
		const sample = `export const TEAM_URL_FILTERS: UrlFiltersSchema<{ status: string | undefined }> = {
			status: { type: 'string', label: 'Status' },
			manager: { type: 'string', label: 'Manager' }
		};`;
		expect(urlFilterKeys(sample)).toEqual(['status', 'manager']);
	});

	it('every schema a list names is one the fence can read (a typed constant): none escapes it', () => {
		// the hooks forward a parameter: the url filters their own, the list state its config's (fenced at the config)
		const forwarding = [
			'src/lib/hooks/use-url-filters.svelte.ts',
			'src/lib/hooks/use-list-state.svelte.ts'
		];
		const sources = globSync('src/**/*.{svelte,ts}')
			.map((file) => ({ file: file.replaceAll('\\', '/'), source: readFileSync(file, 'utf8') }))
			.filter(({ file }) => !forwarding.includes(file));
		const unresolved = sources.flatMap(({ file, source }) =>
			unreadableSchemaArgs(file, source, readSource).map((arg) => `${file}: ${arg}`)
		);
		expect(unresolved).toEqual([]);
	});

	it("the fence reads a list config's url schema, and refuses one it cannot read (W3 lists)", () => {
		const typed = `const LEADS_URL: UrlFiltersSchema<X> = { stage: { type: 'string', label: 'Stage' } };
			export const LEADS_LIST: ListConfig<X> = { key: 'crm.leads', fields: [], url: LEADS_URL, accept: {}, sort };
			const list = createListState({ key: 'k', url: LEADS_URL, fields: [], accept: {}, sort });
			const named = createListState(LEADS_LIST);`;
		expect(unreadableSchemaArgs('x.ts', typed, () => null)).toEqual([]);
		const loose = `const list = createListState({ key: 'k', fields: [], url: { member: { type: 'string', label: 'M' } }, sort });
			export const L: ListConfig<X> = { key: 'k', fields: [] };`;
		expect(unreadableSchemaArgs('x.ts', loose, () => null)).toEqual([
			"{ member: { type: 'string', label: 'M' } }",
			'<a list config with no url schema>'
		]);
	});

	it('the fence finds an unannotated schema a list names', () => {
		const sample = `const LOOSE = { member: { type: 'string', label: 'Member' } };
			const f = createUrlFilters(LOOSE);
			const g = readUrlFilters(TYPED, url.searchParams);
			// readUrlFilters(COMMENTED, x)
			export function createUrlFilters<T>(schema: UrlFiltersSchema<T>) {}`;
		expect(namedSchemaArgs(sample)).toEqual(['LOOSE', 'TYPED']);
		expect(declaredSchemas(sample)).toEqual([]);
		expect(
			declaredSchemas(`export const TYPED: UrlFiltersSchema<{ s: string | undefined }> = {`)
		).toEqual(['TYPED']);
	});

	it('the fence refuses a schema argument it cannot read, and resolves a name in its own file (M-13)', () => {
		const files: Record<string, string> = {
			'src/lib/a/schemas.ts':
				'export const TYPED: UrlFiltersSchema<{ s: string | undefined }> = {};',
			'src/lib/a/other.ts': 'export const LOOSE = {};'
		};
		const read = (p: string) => files[p] ?? null;
		const sample = `import { TYPED } from './schemas';
			import { LOOSE as MINE } from './other';
			const a = createUrlFilters(TYPED);
			const b = createUrlFilters(MINE);
			const c = createUrlFilters(SCHEMAS.team);
			const d = createUrlFilters(schemaFor('team'), { accept });
			const e = readUrlFilters({ ...BASE }, url.searchParams);
			const f = createUrlFilters({ status: { type: 'string', label: 'Status' } });
			const g = createUrlFilters(ELSEWHERE);`;
		expect(namedSchemaArgs(sample)).toEqual([
			'TYPED',
			'MINE',
			'SCHEMAS.team',
			"schemaFor('team')",
			'{ ...BASE }',
			'ELSEWHERE'
		]);
		expect(unreadableSchemaArgs('src/lib/a/x.ts', sample, read)).toEqual([
			'MINE',
			'SCHEMAS.team',
			"schemaFor('team')",
			'{ ...BASE }',
			'ELSEWHERE'
		]);
	});

	it('the fence sees a parameter directory', () => {
		const sample = ['src/routes/(app)/settings/users/[[id=uuid]]/+page.svelte'];
		expect(
			routeDirs(PEOPLE_AREAS[0]!, sample).filter((d) => /\[/.test(d.slice(PEOPLE_AREAS[0]!.length)))
		).toHaveLength(1);
	});
});

/**
 * Nor in the query string (RW3-M13): the people apps keep their URL filters to an allowlist that holds no
 * identifier of a person, member or company (`role` is a role id and `import` the id of one import of the log,
 * Team's filter of the members a file brought in: records, which may appear), and no component under them
 * writes a query string of its own. The open record is history state (`createPaneSelection`).
 */
const PEOPLE_COMPONENTS = ['src/lib/features/users', 'src/lib/features/operator'];
const ALLOWED_URL_FILTERS = new Set(['status', 'line', 'role', 'import']);

describe('no person, member or company id in a query string', () => {
	const files = PEOPLE_COMPONENTS.flatMap((dir) => globSync(`${dir}/**/*.{svelte,ts}`));
	const read = (f: string) => readFileSync(f, 'utf8');

	it('the people apps declare URL filters from the allowlist only', () => {
		const declared = files.flatMap((f) => urlFilterKeys(read(f)).map((k) => `${f}: ${k}`));
		expect(declared.length, 'the fence reads the apps that declare filters').toBeGreaterThan(0);
		expect(declared.filter((d) => !ALLOWED_URL_FILTERS.has(d.split(': ')[1]!))).toEqual([]);
	});

	it('no component under them writes a query string itself', () => {
		const writes = files.filter((f) =>
			/goto\(\s*[`'"]\?|searchParams\.set\(|[?&](member|person|tenant|company|id)=/.test(read(f))
		);
		expect(writes).toEqual([]);
	});

	it('the fence reads a declared key', () => {
		const sample = `const f = createUrlFilters<X>({\n\t\tmember: { type: 'string', label: 'Member' }\n\t});`;
		expect(urlFilterKeys(sample)).toEqual(['member']);
	});
});
