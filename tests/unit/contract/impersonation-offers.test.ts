import { globSync, readFileSync } from 'node:fs';
import { parse } from 'svelte/compiler';
import { describe, expect, it } from 'vitest';
import {
	IMPERSONATION_REFUSED,
	type Operation
} from '../../../src/lib/api/generated/impersonation-refused.ts';
import { offers } from '../../../src/lib/api/impersonation-offered-actions.ts';
import { REPORTS } from '../../../src/lib/features/reports/report-catalogue.ts';
import { findEndpoint, normalizePath } from '../../e2e/helpers/contract.ts';
import { gatewayCalls } from '../helpers/gateway-calls.ts';

/**
 * PROVES: every flagged operation a gateway calls, that a session would send with its own token, is named in a real
 * `offers()` call, read from the syntax tree: directly, through an array iterated into `offers`, or as an `op` /
 * `sheetFiles` argument handed to a consumer that itself calls `offers(_, x.op)` (`ExportAction`, the New menu in
 * nav.ts). No exception list. A flagged operation nothing calls is not counted until a call appears.
 * DOES NOT PROVE: that the answer hides anything; that a SECOND button for an operation asked elsewhere is guarded;
 * that an `op` in a file that uses `ExportAction` really reaches its `files` (matched per file, not by data flow).
 */
const session = { impersonation: {} };
const operationOf = new Map(
	[...IMPERSONATION_REFUSED].map((op) => {
		const [method, path] = op.split(' ');
		return [`${method} ${normalizePath(`/api${path}`)}`, op] as const;
	})
);

type Node = any;

function walk(node: Node, visit: (n: Node) => void): void {
	if (Array.isArray(node)) return node.forEach((n) => walk(n, visit));
	if (!node || typeof node !== 'object') return;
	if (typeof node.type === 'string') visit(node);
	Object.values(node).forEach((n) => walk(n, visit));
}

const files = new Map(
	globSync('src/**/*.{ts,svelte}')
		.map((f) => f.replaceAll('\\', '/'))
		.filter((f) => !f.startsWith('src/lib/api/generated/') && !f.startsWith('src/routes/(dev)/'))
		.map((f) => [f, readFileSync(f, 'utf8')] as const)
);

const trees = new Map<string, Node>();
function tree(file: string): Node {
	let ast = trees.get(file);
	if (!ast) {
		const text = files.get(file)!;
		const source = file.endsWith('.svelte') ? text : `<script lang="ts">${text}</script>`;
		trees.set(file, (ast = parse(source, { modern: true })));
	}
	return ast;
}

function imports(file: string): { from: string; names: string[] }[] {
	const found: { from: string; names: string[] }[] = [];
	walk(tree(file), (n) => {
		if (n.type !== 'ImportDeclaration') return;
		const from = String(n.source.value);
		let path = from.replace(/^#lib\//, 'src/lib/');
		if (from.startsWith('.')) path = new URL(from, `file:///${file}`).pathname.slice(1);
		const hit = [path, `${path}.ts`].find((p) => files.has(p));
		found.push({ from: hit ?? from, names: n.specifiers.map((s: Node) => s.local.name) });
	});
	return found;
}

/** The strings an expression can be: literals, and `${entry.path}` filled from the report catalogue. */
function strings(file: string, expr: Node): string[] {
	const found: string[] = [];
	walk(expr, (n) => {
		if (n.type === 'Literal' && typeof n.value === 'string') found.push(n.value);
		if (n.type !== 'TemplateLiteral' || n.expressions.length !== 1) return;
		const [hole] = n.expressions;
		if (hole.type !== 'MemberExpression' || hole.property.name !== 'path') return;
		// `const entry = REPORTS['x']` is that one report; a prop may be any of them
		const key = new RegExp(`const ${hole.object.name} = REPORTS\\['([^']+)'\\]`).exec(
			files.get(file)!
		)?.[1];
		const reports = Object.entries(REPORTS).filter(([name]) => !key || name === key);
		const [before, after] = n.quasis.map((q: Node) => q.value.cooked as string);
		found.push(...reports.map(([, report]) => `${before}${report.path}${after}`));
	});
	return found;
}

function calls(file: string, name: string): Node[] {
	const found: Node[] = [];
	walk(tree(file), (n) => {
		if (n.type === 'CallExpression' && n.callee.name === name) found.push(n);
	});
	return found;
}

/** The files that import the real `offers`, not a local function of that name. */
const askers = [...files.keys()].filter(
	(file) =>
		files.get(file)!.includes('offers') &&
		imports(file).some(
			(i) => i.from === 'src/lib/api/impersonation-offered-actions.ts' && i.names.includes('offers')
		)
);

/** A consumer passes an `op` member it was handed to `offers`. */
const consumes = (file: string) =>
	askers.includes(file) &&
	calls(file, 'offers').some(
		(c) => c.arguments[1].type === 'MemberExpression' && c.arguments[1].property.name === 'op'
	);

function opProperties(file: string): string[] {
	const found: string[] = [];
	walk(tree(file), (n) => {
		if (n.type === 'Property' && n.key.name === 'op') found.push(...strings(file, n.value));
	});
	return found;
}

function askedOperations(): Set<string> {
	const asked: string[] = [];
	for (const file of askers) {
		for (const call of calls(file, 'offers')) asked.push(...strings(file, call.arguments[1]));
		// `[...].every((op) => offers(caps, op))`
		walk(tree(file), (n) => {
			if (n.type !== 'CallExpression' || n.callee.type !== 'MemberExpression') return;
			const param = n.arguments[0]?.params?.[0]?.name;
			let passed = false;
			walk(n.arguments[0]?.body, (b) => {
				if (b.type === 'CallExpression' && b.callee.name === 'offers')
					passed ||= b.arguments[1].name === param;
			});
			if (passed) asked.push(...strings(file, n.callee.object));
		});
	}
	const nav = 'src/lib/config/nav.ts';
	if (consumes(nav)) asked.push(...opProperties(nav));
	const exportAction = 'src/lib/components/data/ExportAction.svelte';
	if (consumes(exportAction)) {
		for (const [file, text] of files) {
			if (!text.includes('ExportAction')) continue;
			const imported = imports(file);
			if (!imported.some((i) => i.from === exportAction)) continue;
			asked.push(...opProperties(file));
			for (const call of calls(file, 'sheetFiles')) {
				const [op] = call.arguments;
				asked.push(...strings(file, op));
				// `sheetFiles(section.op, ...)`: the `op`s of the tables this file imports
				if (op.type === 'MemberExpression' && op.property.name === 'op')
					asked.push(
						...imported.filter((i) => files.has(i.from)).flatMap((i) => opProperties(i.from))
					);
			}
		}
	}
	return new Set(asked);
}

describe('offers()', () => {
	it('refuses a flagged operation a session would send with its own token, and nothing else', () => {
		expect(offers(session, 'POST /v1/saved-views')).toBe(false);
		expect(offers(session, 'GET /v1/search/records')).toBe(true);
		// flagged, but the BFF sends the operator's own token
		expect(offers(session, 'POST /v1/auth/step-up')).toBe(true);
		expect(offers(session, 'GET /v1/platform/stats')).toBe(true);
		expect(offers({}, 'POST /v1/saved-views')).toBe(true);
		expect(offers(undefined, 'POST /v1/saved-views')).toBe(true);
	});
});

describe('no refused operation is offered during impersonation', () => {
	const called = gatewayCalls().calls.flatMap((c) => {
		const endpoint = findEndpoint(c.method, `/api${c.path}`);
		const op =
			endpoint &&
			operationOf.get(`${endpoint.method.toUpperCase()} ${normalizePath(endpoint.path)}`);
		return op ? [{ op, at: `${c.file}:${c.line}` }] : [];
	});

	it('the scan sees the calls', () => {
		expect(called.map((c) => c.op)).toContain('POST /v1/saved-views');
		// a path typed from the report catalogue, expanded by the scan to every report it can be
		expect(called.map((c) => c.op)).toContain(
			'POST /v1/orders/reports/gstr-1-returns/export' satisfies Operation
		);
	});

	it('every one is asked about', () => {
		const asked = askedOperations();
		const unasked = called
			.filter((c) => !offers(session, c.op) && !asked.has(c.op))
			.map((c) => `${c.op} (${c.at})`);
		expect([...new Set(unasked)].sort()).toEqual([]);
	});
});
