/**
 * Finds the hand-written whole-DTO literals in a test file: an object literal whose own top-level keys include at
 * least four of the keys Go requires of one generated `*Dto` / `*Response` / `*Summary`. The overrides a factory
 * call receives (`fakeLead({ ... })`, `stockBatch({ ... })`) are not a literal: the factory makes the record.
 * The guard test (`tests/unit/contract/dto-literals.test.ts`) fails on any; the tests build their records with the
 * generator in `tests/support/fake` and override only what they assert.
 */
import * as ts from 'typescript/ast';

import { parseTs } from '../../scripts/arch/lib/parse-ts.mjs';
import { z } from 'zod';
import * as contract from '../../src/lib/api/generated/openapi-zod.ts';

const MIN_KEYS = 4;
/** A small record (two or three required keys) counts when the literal names every one and nothing else. */
const MIN_SMALL_KEYS = 2;
const NAMED = /(Dto|Response|Summary)$/;
/** The envelope of a list or a search holds records, not data of its own: its records are what must be generated. */
const ENVELOPE = /^(List|Search)\w*Response$/;
/** A call whose object argument is the overrides of a factory (`fakeX(`, `stockBatch(`, `fake(schema, {`). */
const FACTORY = /^(fake[A-Z]?\w*|caps|memberReads|stock[A-Z]\w*|signIn\w*)$/;
/** What a test EXPECTS (a request body, an output) is compared, not served: `expect(sent).toMatchObject({ ... })`. */
const EXPECTATION =
	/^(toMatchObject|toEqual|toStrictEqual|toContainEqual|toHaveBeenCalledWith|objectContaining)$/;
/** The input a schema test feeds the schema under test (`schema.safeParse({ ... })`): the test writes it by design. */
const INPUT_UNDER_TEST = /^(safeParse|parse|validateFixture)$/;
/** A table row's expectation or form input (`{ fields, sent }`): what a test sends and what it expects Go to get. */
const EXPECTED_PROP = /^(sent|fields|expected|FORM_\w+)$/;

interface Shape {
	name: string;
	required: readonly string[];
	all: readonly string[];
}

function shapes(): Shape[] {
	const out: Shape[] = [];
	for (const [name, schema] of Object.entries(contract)) {
		if (!NAMED.test(name) || ENVELOPE.test(name) || !(schema instanceof z.ZodObject)) continue;
		if ('has_more' in schema.shape) continue; // a keyset page
		const required = Object.entries(schema.shape)
			.filter(([, field]) => !(field as z.ZodType).safeParse(undefined).success)
			.map(([key]) => key);
		if (required.length >= MIN_SMALL_KEYS)
			out.push({ name, required, all: Object.keys(schema.shape) });
	}
	return out;
}

const SHAPES = shapes();

/** The request bodies: a literal that is exactly one of these is what a test SENDS, however alike its record is. */
const REQUESTS: Shape[] = Object.entries(contract).flatMap(([name, schema]) => {
	if (!/Request$/.test(name) || !(schema instanceof z.ZodObject)) return [];
	const required = Object.entries(schema.shape)
		.filter(([, field]) => !(field as z.ZodType).safeParse(undefined).success)
		.map(([key]) => key);
	return required.length > 0 ? [{ name, required, all: Object.keys(schema.shape) }] : [];
});
const isRequest = (keys: ReadonlySet<string>): boolean =>
	REQUESTS.some(
		(r) => r.required.every((k) => keys.has(k)) && [...keys].every((k) => r.all.includes(k))
	);

/** The keys of each field the contract declares as an unnamed object (`OrderDto.stock_release`), by field name. */
function inlineFields(): Map<string, ReadonlySet<string>> {
	const named = new Set<unknown>(Object.values(contract));
	const out = new Map<string, ReadonlySet<string>>();
	for (const schema of named) {
		if (!(schema instanceof z.ZodObject)) continue;
		for (const [key, field] of Object.entries(schema.shape)) {
			let inner = field as z.ZodType;
			while (inner instanceof z.ZodOptional || inner instanceof z.ZodNullable)
				inner = inner.unwrap() as z.ZodType;
			if (inner instanceof z.ZodObject && !named.has(inner))
				out.set(key, new Set(Object.keys(inner.shape)));
		}
	}
	return out;
}

const INLINE = inlineFields();

/** A literal under an inline field is that field's value, however alike a named record is. */
function isInlineFieldValue(node: ts.Node, keys: ReadonlySet<string>): boolean {
	const p = node.parent;
	const fields = ts.isPropertyAssignment(p) ? INLINE.get(keyName(p.name) ?? '') : undefined;
	return !!fields && [...keys].every((k) => fields.has(k));
}

/** Whether a literal with these keys is a whole record of the shape: four of the keys Go requires, or all of a small one. */
const isRecordOf = (shape: Shape, keys: ReadonlySet<string>): boolean => {
	const named = shape.required.filter((k) => keys.has(k)).length;
	if (shape.required.length >= MIN_KEYS) return named >= MIN_KEYS;
	return named === shape.required.length && [...keys].every((k) => shape.all.includes(k));
};

const keyName = (name: ts.PropertyName): string | undefined =>
	ts.isIdentifier(name) || ts.isStringLiteral(name) ? name.text : undefined;

function calleeName(call: ts.CallExpression): string {
	const e = call.expression;
	return ts.isIdentifier(e) ? e.text : ts.isPropertyAccessExpression(e) ? e.name.text : '';
}

/**
 * Inside the argument of a factory call (its overrides, at any depth), of an expectation or of a schema under test:
 * what a factory is told, what a test compares and what it feeds a schema is not a record the test serves.
 */
function inFactoryOrExpectation(node: ts.Node): boolean {
	for (let n = node.parent; n; n = n.parent) {
		if (ts.isCallExpression(n)) {
			const name = calleeName(n);
			if (FACTORY.test(name) || EXPECTATION.test(name) || INPUT_UNDER_TEST.test(name)) return true;
		}
		if (ts.isPropertyAssignment(n) && EXPECTED_PROP.test(keyName(n.name) ?? '')) return true;
		if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && EXPECTED_PROP.test(n.name.text))
			return true;
		if (ts.isBlock(n) || ts.isSourceFile(n)) return false;
	}
	return false;
}

export interface DtoLiteral {
	line: number;
	dto: string;
}

export function findDtoLiterals(file: string, source: string): DtoLiteral[] {
	const sf = parseTs(file, source);
	const found: DtoLiteral[] = [];
	const visit = (node: ts.Node): void => {
		if (ts.isObjectLiteralExpression(node) && !inFactoryOrExpectation(node)) {
			const keys = new Set(
				node.properties.flatMap((p) =>
					(ts.isPropertyAssignment(p) || ts.isShorthandPropertyAssignment(p)) && p.name
						? [keyName(p.name) ?? '']
						: []
				)
			);
			const shape =
				isRequest(keys) || isInlineFieldValue(node, keys)
					? undefined
					: SHAPES.find((s) => isRecordOf(s, keys));
			if (shape)
				found.push({
					line: sf.getLineAndCharacterOfPosition(node.getStart()).line + 1,
					dto: shape.name
				});
		}
		node.forEachChild(visit);
	};
	visit(sf);
	return found;
}
