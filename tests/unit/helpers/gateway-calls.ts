/**
 * Every Go call in `src/` with the path it sends, evaluated from the syntax tree with the type checker: constants,
 * path builders, and the parameters of a wrapper (through its callers). A runtime value is `{}`. A call whose path
 * does not come out as a `/...` string is reported as unresolved, never skipped.
 */
import { globSync, readFileSync } from 'node:fs';
import { relative } from 'node:path';
import * as ts from 'typescript/ast';
import {
	API,
	isStringLiteralType,
	isUnionType,
	SymbolFlags,
	type Symbol as TsSymbol,
	type Type
} from 'typescript/sync';

export type Call = { file: string; line: number; method: string; path: string };

const HOLE = '{}';

export function gatewayCalls(): { calls: Call[]; unresolved: string[] } {
	const api = new API();
	const config = api.parseConfigFile('tsconfig.json');
	if (config.errors.length) throw new Error(config.errors.map((e) => e.text).join('\n'));
	// The checker reads `.ts` only; components are read as text below.
	const program = api.createProgram(
		config.fileNames.filter((f) => !f.endsWith('.svelte')),
		config.options
	);
	const { checker } = program.getProject();
	const sources = program.getSourceFileNames().flatMap((fileName) => {
		const name = relative(process.cwd(), fileName).replaceAll('\\', '/');
		return name.startsWith('src/') && !name.endsWith('.test.ts')
			? [program.getSourceFile(fileName)!]
			: [];
	});

	const where = (node: ts.Node) => {
		const sf = node.getSourceFile();
		return {
			file: relative(process.cwd(), sf.fileName).replaceAll('\\', '/'),
			line: sf.getLineAndCharacterOfPosition(node.getStart()).line + 1
		};
	};
	// Filled in one request below: a round trip per identifier is slow.
	const located = new Map<ts.Node, TsSymbol | undefined>();
	const symbolAt = (node: ts.Node) => {
		const symbol = ts.isShorthandPropertyAssignment(node.parent)
			? checker.getShorthandAssignmentValueSymbol(node.parent)
			: located.has(node)
				? located.get(node)
				: checker.getSymbolAtLocation(node);
		return symbol && symbol.flags & SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
	};
	const nameOf = (e: ts.Expression) => (ts.isPropertyAccessExpression(e) ? e.name : e);
	const declarationOf = (e: ts.Expression) => symbolAt(nameOf(e))?.declarations[0]?.resolve();

	const callsOf = new Map<ts.Declaration, ts.CallExpression[]>();
	const every: ts.Node[] = [];
	const walk = (node: ts.Node) => {
		every.push(node);
		node.forEachChild(walk);
	};
	sources.forEach(walk);
	const identifiers = every.filter(ts.isIdentifier);
	checker
		.getSymbolAtLocation(identifiers)
		.forEach((symbol, i) => located.set(identifiers[i]!, symbol));
	for (const node of every) {
		if (!ts.isCallExpression(node)) continue;
		const target = declarationOf(node.expression);
		if (target) callsOf.set(target, [...(callsOf.get(target) ?? []), node]);
	}

	// The compiler program does not read `.svelte`: a wrapper a component names may get paths from it.
	const components = globSync('src/**/*.svelte').map(
		(file) => [file, readFileSync(file, 'utf8')] as const
	);
	const namedByComponent = (d: ts.Declaration) => {
		const name = (d as { name?: ts.Node }).name?.getText();
		const imported = new RegExp(`import\\s*\\{[^}]*\\b${name}\\b[^}]*\\}\\s*from`);
		return !!name && components.some(([, text]) => imported.test(text));
	};

	// every function referred to other than by calling it
	const asValue = new Set<ts.Declaration>();
	for (const node of every) {
		if (!ts.isIdentifier(node)) continue;
		const use = ts.isPropertyAccessExpression(node.parent) ? node.parent : node;
		if (ts.isCallExpression(use.parent) && use.parent.expression === use) continue;
		if (ts.isImportSpecifier(node.parent) || ts.isExportSpecifier(node.parent)) continue;
		// `typeof f` reads the type, it hands nothing on
		if (ts.isTypeQueryNode(node.parent)) continue;
		const d = symbolAt(node)?.declarations[0]?.resolve();
		if (d && (d as { name?: ts.Node }).name !== node) asValue.add(d);
	}

	/** The function a declaration names: itself, or the arrow or function it is bound to. */
	const functionOf = (d: ts.Declaration | undefined): ts.FunctionLikeDeclaration | undefined => {
		if (!d) return undefined;
		if (ts.isFunctionDeclaration(d) || ts.isMethodDeclaration(d)) return d;
		const bound =
			ts.isVariableDeclaration(d) || ts.isPropertyAssignment(d) ? d.initializer : undefined;
		return bound && (ts.isArrowFunction(bound) || ts.isFunctionExpression(bound))
			? bound
			: undefined;
	};
	const returned = (fn: ts.FunctionLikeDeclaration): ts.Expression[] => {
		if (!fn.body) return [];
		if (!ts.isBlock(fn.body)) return [fn.body];
		const found: ts.Expression[] = [];
		const visit = (node: ts.Node) => {
			if (ts.isReturnStatement(node) && node.expression) found.push(node.expression);
			else if (!ts.isFunctionLike(node)) node.forEachChild(visit);
		};
		visit(fn.body);
		return found;
	};

	type Env = ReadonlyMap<ts.Declaration, ts.Expression>;
	type Picked = ReadonlyMap<ts.Declaration, string>;
	const concat = (a: string[], b: string[]) => a.flatMap((x) => b.map((y) => x + y));
	const oneOf = (all: string[]) => (all.length ? [...new Set(all)] : [HOLE]);

	/** The keys of an `OBJECT[key]` inside `e` that are a union and not yet picked: the first such key. */
	function openKey(e: ts.Node, picked: Picked): [ts.Declaration, string[]] | undefined {
		if (ts.isElementAccessExpression(e) && ts.isIdentifier(e.argumentExpression)) {
			const d = declarationOf(e.argumentExpression);
			const type = checker.getTypeAtLocation(e.argumentExpression);
			if (d && !picked.has(d) && type && isUnionType(type)) {
				const types = type.getTypes();
				if (types.every(isStringLiteralType)) return [d, types.map((t) => t.value)];
			}
		}
		return e.forEachChild((child) => openKey(child, picked));
	}
	/** The expression's type with each picked key put in. */
	function typeOf(e: ts.Expression, picked: Picked): Type {
		const member = (object: ts.Expression, name: string) => {
			const symbol = checker.getPropertyOfType(typeOf(object, picked), name);
			return symbol && checker.getTypeOfSymbolAtLocation(symbol, e);
		};
		if (ts.isElementAccessExpression(e) && ts.isIdentifier(e.argumentExpression)) {
			const d = declarationOf(e.argumentExpression);
			const key = d && picked.get(d);
			if (key !== undefined) return member(e.expression, key) ?? checker.getTypeAtLocation(e)!;
		}
		if (ts.isPropertyAccessExpression(e))
			return member(e.expression, e.name.text) ?? checker.getTypeAtLocation(e)!;
		return checker.getTypeAtLocation(e)!;
	}

	/** The object literals an expression can be: written in place, a constant, or what a function returns. */
	function literals(e: ts.Expression, seen: ReadonlySet<ts.Node>): ts.ObjectLiteralExpression[] {
		if (ts.isObjectLiteralExpression(e)) return [e];
		if (ts.isAwaitExpression(e) || ts.isParenthesizedExpression(e))
			return literals(e.expression, seen);
		const d = declarationOf(ts.isCallExpression(e) ? e.expression : e);
		if (!d || seen.has(d)) return [];
		const next = new Set(seen).add(d);
		if (ts.isCallExpression(e)) {
			const fn = functionOf(d);
			return fn ? returned(fn).flatMap((r) => literals(r, next)) : [];
		}
		return ts.isVariableDeclaration(d) && d.initializer ? literals(d.initializer, next) : [];
	}

	/** The strings an expression can be. */
	function values(
		e: ts.Expression,
		env: Env,
		seen: ReadonlySet<ts.Node>,
		picked: Picked = new Map()
	): string[] {
		const key = ts.isTemplateExpression(e) ? openKey(e, picked) : undefined;
		if (key)
			return oneOf(key[1].flatMap((k) => values(e, env, seen, new Map(picked).set(key[0], k))));
		const go = (x: ts.Expression) => values(x, env, seen, picked);
		if (ts.isStringLiteralLikeNode(e)) return [e.text];
		if (ts.isTemplateExpression(e))
			return e.templateSpans.reduce(
				(acc, span) => concat(concat(acc, go(span.expression)), [span.literal.text]),
				[e.head.text]
			);
		if (
			ts.isParenthesizedExpression(e) ||
			ts.isAsExpression(e) ||
			ts.isSatisfiesExpression(e) ||
			ts.isNonNullExpression(e)
		)
			return go(e.expression);
		if (ts.isConditionalExpression(e)) return oneOf([...go(e.whenTrue), ...go(e.whenFalse)]);
		if (ts.isBinaryExpression(e) && e.operatorToken.kind === ts.SyntaxKind.PlusToken)
			return concat(go(e.left), go(e.right));

		const type = typeOf(e, picked);
		const members = isUnionType(type) ? type.getTypes() : [type];
		if (members.every(isStringLiteralType)) return members.map((t) => t.value);

		if (ts.isCallExpression(e)) {
			const fn = functionOf(declarationOf(e.expression));
			if (!fn || seen.has(fn)) return [HOLE];
			const args = new Map(env);
			fn.parameters.forEach((p, i) => {
				const arg = e.arguments[i] ?? p.initializer;
				if (arg) args.set(p, arg);
			});
			const inner = new Set(seen).add(fn);
			return oneOf(returned(fn).flatMap((r) => values(r, args, inner)));
		}

		if (ts.isPropertyAccessExpression(e)) {
			const read = literals(e.expression, seen).flatMap((object) =>
				object.properties.flatMap((p) =>
					ts.isPropertyAssignment(p) && p.name.getText() === e.name.text
						? values(p.initializer, env, new Set(seen).add(p))
						: []
				)
			);
			if (read.length) return oneOf(read);
		}

		if (!ts.isIdentifier(e) && !ts.isPropertyAccessExpression(e)) return [HOLE];
		const d = declarationOf(e);
		if (!d || seen.has(d)) return [HOLE];
		const next = new Set(seen).add(d);
		const bound = env.get(d);
		if (bound) return values(bound, new Map(), next);
		if ((ts.isVariableDeclaration(d) || ts.isPropertyAssignment(d)) && d.initializer)
			return values(d.initializer, env, next);
		if (ts.isParameterDeclaration(d) && ts.isFunctionLike(d.parent)) {
			// a wrapper: whatever its callers pass
			const fn = d.parent;
			const owner = (
				ts.isArrowFunction(fn) || ts.isFunctionExpression(fn) ? fn.parent : fn
			) as ts.Declaration;
			const index = (fn.parameters as ts.NodeArray<ts.ParameterDeclaration>).indexOf(d);
			// handed on as a value or named by a component, it also gets paths no call here shows: a hole for those
			return oneOf(
				(asValue.has(owner) || namedByComponent(owner) ? [HOLE] : []).concat(
					(callsOf.get(owner) ?? []).flatMap((call) => {
						const arg = call.arguments[index] ?? d.initializer;
						return arg ? values(arg, new Map(), next) : [];
					})
				)
			);
		}
		return [HOLE];
	}

	// The two doors to Go: the methods of bff-client.ts's `api`, and the server's goFetch / goAuthFetch.
	const clientMethod = (node: ts.Node) => {
		if (!ts.isPropertyAccessExpression(node)) return undefined;
		const d = symbolAt(node.name)?.declarations[0]?.resolve();
		const object = d?.parent?.parent;
		return d &&
			object &&
			d.getSourceFile().fileName.endsWith('/src/lib/api/bff-client.ts') &&
			ts.isVariableDeclaration(object) &&
			object.name.getText() === 'api'
			? node.name.text
			: undefined;
	};
	const methodOption = (call: ts.CallExpression, fallback: string) => {
		for (const arg of call.arguments) {
			if (!ts.isObjectLiteralExpression(arg)) continue;
			for (const p of arg.properties)
				if (ts.isPropertyAssignment(p) && p.name.getText() === 'method')
					return values(p.initializer, new Map(), new Set());
		}
		return [fallback];
	};

	const calls: Call[] = [];
	const unresolved: string[] = [];
	const report = (node: ts.Node, what: string) => {
		const { file, line } = where(node);
		unresolved.push(`${file}:${line} ${what}`);
	};
	for (const node of every) {
		// a client method taken as a value would send paths this never sees
		if (
			clientMethod(node) &&
			!(ts.isCallExpression(node.parent) && node.parent.expression === node)
		)
			report(node, `${node.getText()} is not called here`);
		if (!ts.isCallExpression(node)) continue;
		const client = clientMethod(node.expression);
		const server = /^go(Auth)?Fetch$/.exec(symbolAt(nameOf(node.expression))?.name ?? '')?.[0];
		if (!client && !server) continue;
		const methods = client
			? [client === 'createResource' ? 'POST' : /^[a-z]+/.exec(client)![0].toUpperCase()]
			: methodOption(node, server === 'goAuthFetch' ? 'POST' : 'GET');
		const parameters = checker.getResolvedSignature(node)!.getParameters();
		const at = client ? 0 : parameters.findIndex((p) => p.name === 'path');
		const argument = node.arguments[at];
		if (!argument) {
			report(node, 'has no `path` argument to read');
			continue;
		}
		for (const sent of values(argument, new Map(), new Set())) {
			const path = sent.split('?')[0]!;
			if (!path.startsWith('/')) report(node, `${argument.getText()} -> ${sent}`);
			else for (const m of methods) calls.push({ ...where(node), method: m.toUpperCase(), path });
		}
	}
	for (const [file, text] of components)
		if (/import\s*\{[^}]*\bapi\b[^}]*\}\s*from\s*['"][^'"]*api\/client/.test(text))
			unresolved.push(`${file}: a component imports the client's api`);
	api.close();
	return { calls, unresolved };
}
