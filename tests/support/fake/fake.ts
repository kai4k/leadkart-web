/**
 * `fake(schema, overrides?, options?)`: a value Go could send, read off the generated Zod 4 schema (from Go's
 * OpenAPI), so a field Go adds is filled the day the schema is regenerated and no test writes a whole DTO by hand.
 *
 * The walk covers what `openapi-zod.ts` uses: objects (passthrough), arrays (length bounds), enums, literals, unions
 * (discriminated or not), nullable, optional and default, intersections, records, and strings by format (uuid,
 * email, datetime, date, url, regex) and length, numbers by bounds and integer-ness. A schema it does not cover
 * throws, naming the path, instead of guessing.
 *
 * Every value is drawn from a seeded Faker (one per field, seeded by the call's seed and the field's path) (`./seed.ts`) and one fixed clock (`./clock.ts`); a field's NAME picks a
 * realistic Indian pharma value where the schema cannot say (`./hints.ts`). Then the overrides are merged in (plain
 * objects deep, everything else replaced; `undefined` removes a field), a factory's refinement restores the
 * invariants a random value would break, and the result is parsed by the schema: what comes back always passes it.
 *
 * Optional fields are left out unless asked for (`include`, or `optionals: 'all'`): Go omits what it does not have,
 * and a test names what it needs.
 */
import { Faker, base, en, en_IN } from '@faker-js/faker';
import { z } from 'zod';
import { dayOf, pastInstant } from './clock.ts';
import { createRecordScope, hintFor, type Hints, type RecordScope } from './hints.ts';
import { sampleRegex } from './regex.ts';
import { hashSeed, resolveSeed, type Seed } from './seed.ts';

/** Overrides: a deep partial of what the schema takes, arrays whole (an array override replaces the array). */
type DeepPartial<T> = T extends readonly unknown[]
	? T
	: T extends object
		? { [K in keyof T]?: DeepPartial<T[K]> | undefined }
		: T;
export type Overrides<S extends z.ZodType> = DeepPartial<z.input<S>>;

/** What a refinement sees: the merged value to fix in place, the keys the caller set (never touched), the Faker. */
export interface RefineContext {
	given: Readonly<Record<string, unknown>>;
	f: Faker;
	/** True when the caller set this top-level field: a refinement leaves it alone. */
	isGiven(key: string): boolean;
}
export type Refine<T> = (value: T, c: RefineContext) => void;

export interface FakeOptions<T = unknown> {
	/** Pins the value: same schema, overrides and seed give the same value. Default: the running test's title. */
	seed?: Seed;
	/** `'all'` fills every optional field (deep); the default leaves them out except the `include`d ones. */
	optionals?: 'omit' | 'all';
	/** Dotted paths of optional fields to fill (`'city'`, `'admin_address.city'`; array indexes are not written). */
	include?: readonly string[];
	/** This record's own field generators, by field name; they win over the shared table. */
	hints?: Hints;
	/** Restores the invariants of the DTO after the overrides are in (see `./fake-record-factories.ts`). */
	refine?: Refine<T>;
	/**
	 * Unit tests only: the overrides are not held to the schema (an id like `'m1'`, a status the web must survive),
	 * because the test is about what the web does with that value. Everything the test did not name is still
	 * generated from the contract. The browser suites never use it: their bodies are what Go could send.
	 */
	lenient?: boolean;
}

// ── the walk ────────────────────────────────────────────────────────

interface Def {
	type: string;
	[k: string]: any;
}
interface Check {
	check: string;
	[k: string]: any;
}
interface Walk {
	/** This node's own random stream: seeded by the call's seed and the node's place (`At.salt`), see `child`. */
	f: Faker;
	seed: string;
	options: FakeOptions<any>;
}
interface At {
	key: string;
	path: string;
	siblings: readonly string[];
	record: RecordScope;
	/** Where the node is, with array indexes (`.items[2].name`): what its random stream is seeded from. */
	salt: string;
	/** The object being generated is an array element: it is a record of its own (its own place, person, product). */
	element: boolean;
}

/**
 * A node's own stream, seeded from (seed, place): a value depends on its own path alone, so a field added to the
 * contract, or a hint edited, moves that field and none of the values drawn after it.
 */
const childOf = (w: Walk, salt: string): Walk => ({ ...w, f: seededFaker(`${w.seed}${salt}`) });

const defOf = (schema: z.ZodType): Def => (schema as unknown as { _zod: { def: Def } })._zod.def;
const checksOf = (def: Def): Check[] =>
	(def.checks ?? []).map((c: { _zod: { def: Check } }) => c._zod.def);
/** A string's or an array's length bounds (`length` sets both). */
function lengthBounds(checks: Check[]): { min?: number; max?: number } {
	const exact = checks.find((c) => c.check === 'length_equals')?.length as number | undefined;
	return {
		min: exact ?? checks.find((c) => c.check === 'min_length')?.minimum,
		max: exact ?? checks.find((c) => c.check === 'max_length')?.maximum
	};
}
const accepts = (schema: z.ZodType, value: unknown) =>
	value !== undefined && schema.safeParse(value).success;

/** The field's hint when its own schema accepts it (an instant may stand in as its calendar day). */
function hinted(schema: z.ZodType, at: At, w: Walk): unknown {
	const candidate = hintFor(
		{ f: w.f, key: at.key, siblings: at.siblings, record: at.record },
		w.options.hints
	);
	if (accepts(schema, candidate)) return candidate;
	if (typeof candidate === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(candidate)) {
		const day = dayOf(candidate);
		if (accepts(schema, day)) return day;
	}
	return undefined;
}

function aString(schema: z.ZodType, def: Def, at: At, w: Walk): string {
	const hint = hinted(schema, at, w);
	if (typeof hint === 'string') return hint;
	const { f } = w;
	const checks = checksOf(def);
	const format = checks.find((c) => c.check === 'string_format');
	if (format) {
		switch (format.format) {
			case 'uuid':
			case 'guid':
				return f.string.uuid();
			case 'email':
				return `member${f.number.int({ min: 1, max: 999 })}@example.in`;
			case 'datetime':
				return pastInstant(f);
			case 'date':
				return dayOf(pastInstant(f));
			case 'url':
				return `https://example.in/${f.string.alphanumeric(8).toLowerCase()}`;
			case 'regex':
				return sampleRegex(format.pattern as RegExp, (min, max) => f.number.int({ min, max }));
			default:
				throw new Error(
					`fake(): no generator for the string format "${format.format}" at ${at.path}`
				);
		}
	}
	const bounds = lengthBounds(checks);
	const min = bounds.min ?? 1;
	const max = bounds.max ?? min + 40;
	let text = f.word.words({ count: { min: 1, max: 3 } });
	while (text.length < min) text += ` ${f.word.sample()}`;
	text = text.slice(0, max);
	// a cut that ends on a space would read as padding
	return text.length > 1 && text.endsWith(' ') ? `${text.slice(0, -1)}a` : text;
}

const INT_FORMATS = new Set(['int32', 'uint32', 'safeint']);
/** An open range is kept near its bound: a count, a price or a level, not a 2 147 483 647. */
const SPAN = 1000;

function aNumber(schema: z.ZodType, def: Def, at: At, w: Walk): number {
	const hint = hinted(schema, at, w);
	if (typeof hint === 'number') return hint;
	const checks = checksOf(def);
	const isInt = checks.some((c) => c.check === 'number_format' && INT_FORMATS.has(c.format));
	const gt = checks.find((c) => c.check === 'greater_than');
	const lt = checks.find((c) => c.check === 'less_than');
	const step = isInt ? 1 : 0.01;
	let lo = gt ? gt.value + (gt.inclusive ? 0 : step) : undefined;
	let hi = lt ? lt.value - (lt.inclusive ? 0 : step) : undefined;
	lo ??= hi !== undefined && hi < 0 ? hi - SPAN : 0;
	hi = Math.min(hi ?? lo + SPAN, lo + SPAN);
	if (isInt) return w.f.number.int({ min: Math.ceil(lo), max: Math.floor(hi) });
	return w.f.number.float({ min: lo, max: hi, fractionDigits: 2 });
}

function anObject(def: Def, at: At, w: Walk): Record<string, unknown> {
	const shape = def.shape as Record<string, z.ZodType>;
	const keys = Object.keys(shape);
	const record = at.element
		? createRecordScope((name) => seededFaker(`${w.seed}${at.salt}#record:${name}`))
		: at.record;
	const out: Record<string, unknown> = {};
	for (const key of keys) {
		const child = shape[key];
		const path = at.path ? `${at.path}.${key}` : key;
		const fill =
			defOf(child).type !== 'optional' ||
			w.options.optionals === 'all' ||
			(w.options.include ?? []).includes(path);
		if (!fill) continue;
		const salt = `${at.salt}.${key}`;
		const value = walk(
			child,
			{ key, path, siblings: keys, record, element: false, salt },
			childOf(w, salt)
		);
		if (value !== undefined) out[key] = value;
	}
	return out;
}

function anArray(def: Def, at: At, w: Walk): unknown[] {
	const bounds = lengthBounds(checksOf(def));
	const min = bounds.min ?? 0;
	const max = bounds.max ?? Infinity;
	const lo = Math.max(min, Math.min(1, max));
	const n = w.f.number.int({ min: lo, max: Math.min(max, lo + 2) });
	return Array.from({ length: n }, (_, i) => {
		const salt = `${at.salt}[${i}]`;
		return walk(def.element, { ...at, element: true, salt }, childOf(w, salt));
	});
}

const NOTHING = new Set(['null', 'undefined', 'void']);

/** Every kind of node Go's schemas use, by Zod 4's `def.type`. */
const NODES: Readonly<Record<string, (schema: z.ZodType, def: Def, at: At, w: Walk) => unknown>> = {
	string: aString,
	number: aNumber,
	boolean: (schema, _def, at, w) => {
		const hint = hinted(schema, at, w);
		return typeof hint === 'boolean' ? hint : w.f.datatype.boolean();
	},
	enum: (schema, def, at, w) => {
		const hint = hinted(schema, at, w);
		if (hint !== undefined) return hint;
		const values = Object.values(def.entries as Record<string, string | number>);
		// '' is how Go's enums say "not set": a real value reads better, '' only when it is the only one
		const real = values.filter((v) => v !== '');
		return w.f.helpers.arrayElement(real.length > 0 ? real : values);
	},
	literal: (_schema, def, _at, w) => w.f.helpers.arrayElement(def.values as unknown[]),
	null: () => null,
	undefined: () => undefined,
	void: () => undefined,
	// the contract's only custom node is `z.instanceof(File)`: a multipart upload's file
	custom: () => new File(['fake'], 'upload.png', { type: 'image/png' }),
	unknown: (_schema, _def, _at, w) => w.f.word.sample(),
	any: (_schema, _def, _at, w) => w.f.word.sample(),
	object: (_schema, def, at, w) => anObject(def, at, w),
	array: (_schema, def, at, w) => anArray(def, at, w),
	optional: (_schema, def, at, w) => walk(def.innerType, at, w),
	nullable: (_schema, def, at, w) => walk(def.innerType, at, w),
	nonoptional: (_schema, def, at, w) => walk(def.innerType, at, w),
	readonly: (_schema, def, at, w) => walk(def.innerType, at, w),
	catch: (_schema, def, at, w) => walk(def.innerType, at, w),
	default: (_schema, def) => structuredClone(def.defaultValue),
	prefault: (_schema, def, at, w) => walk(def.innerType, at, w),
	pipe: (_schema, def, at, w) => walk(def.in, at, w),
	lazy: (_schema, def, at, w) => walk(def.getter(), at, w),
	union: (_schema, def, at, w) => {
		const options = def.options as z.ZodType[];
		const real = options.filter((o) => !NOTHING.has(defOf(o).type));
		return walk(w.f.helpers.arrayElement(real.length > 0 ? real : options), at, w);
	},
	intersection: (_schema, def, at, w) => merge(walk(def.left, at, w), walk(def.right, at, w)),
	record: (_schema, def, at, w) => {
		const n = w.f.number.int({ min: 1, max: 2 });
		const out: Record<string, unknown> = {};
		for (let i = 0; i < n; i++) {
			const keySalt = `${at.salt}<key${i}>`;
			const valueSalt = `${at.salt}<value${i}>`;
			const key = walk(
				def.keyType,
				{ ...at, key: `${at.key}_key`, salt: keySalt },
				childOf(w, keySalt)
			);
			out[String(key)] = walk(
				def.valueType,
				{ ...at, element: true, salt: valueSalt },
				childOf(w, valueSalt)
			);
		}
		return out;
	},
	tuple: (_schema, def, at, w) =>
		(def.items as z.ZodType[]).map((item, i) => {
			const salt = `${at.salt}[${i}]`;
			return walk(item, { ...at, element: true, salt }, childOf(w, salt));
		})
};

function walk(schema: z.ZodType, at: At, w: Walk): unknown {
	const def = defOf(schema);
	const node = NODES[def.type];
	if (!node)
		throw new Error(
			`fake(): no generator for the Zod type "${def.type}" at ${at.path || '(root)'}`
		);
	return node(schema, def, at, w);
}

// ── overrides, refinement, the final parse ──────────────────────────

const isPlain = (v: unknown): v is Record<string, unknown> =>
	typeof v === 'object' && v !== null && !Array.isArray(v);

const EXACT = '$exact';

/**
 * An override that REPLACES the generated object instead of merging into it: a map whose keys the test lists
 * (`leads_by_stage: exact({ new: 3 })`, an empty one included). The generator would otherwise add keys of its own.
 */
export const exact = <T extends object>(value: T): T => ({ ...value, [EXACT]: true });

/** Every `exact()` marker removed, at any depth (inside an array override or another `exact` included). */
function stripExact(value: unknown): unknown {
	if (Array.isArray(value)) return value.map(stripExact);
	const proto =
		typeof value === 'object' && value !== null ? Object.getPrototypeOf(value) : undefined;
	if (proto !== Object.prototype && proto !== null) return value;
	return Object.fromEntries(
		Object.entries(value as Record<string, unknown>)
			.filter(([k]) => k !== EXACT)
			.map(([k, v]) => [k, stripExact(v)])
	);
}

/** Plain objects merge deep; anything else (arrays included) replaces; an `undefined` override removes the field. */
function merge(base: unknown, over: unknown): unknown {
	if (isPlain(over) && over[EXACT] === true) {
		return over;
	}
	if (!isPlain(base) || !isPlain(over)) return over === undefined ? base : over;
	const out: Record<string, unknown> = { ...base };
	for (const [key, value] of Object.entries(over)) {
		if (value === undefined) delete out[key];
		else out[key] = merge(out[key], value);
	}
	return out;
}

/** The record's own id, when the caller named it: the same id is the same record (see `./seed.ts`). */
function identityOf(overrides: unknown): string | undefined {
	if (!isPlain(overrides)) return undefined;
	const id = overrides.id ?? overrides.membership_id;
	return typeof id === 'string' ? id : undefined;
}

/** A seeded Faker on the en_IN locale (English fallback): names, cities and phone shapes of India. */
function seededFaker(seed: string): Faker {
	const f = new Faker({ locale: [en_IN, en, base] });
	f.seed(hashSeed(seed));
	return f;
}

export function fake<S extends z.ZodType>(
	schema: S,
	overrides: Overrides<S> = {} as Overrides<S>,
	options: FakeOptions<z.output<S>> = {}
): z.output<S> {
	const seed = resolveSeed(options.seed, identityOf(overrides));
	const f = seededFaker(seed);
	const w: Walk = { f, seed, options };
	const root: At = {
		key: '',
		path: '',
		siblings: [],
		record: createRecordScope((name) => seededFaker(`${seed}#record:${name}`)),
		element: false,
		salt: ''
	};
	const given: Record<string, unknown> = isPlain(overrides) ? structuredClone(overrides) : {};
	const generated = walk(schema, root, w);
	const value = Object.keys(given).length > 0 ? stripExact(merge(generated, given)) : generated;
	options.refine?.(value as z.output<S>, {
		given,
		f,
		isGiven: (key) => Object.hasOwn(given, key)
	});
	if (options.lenient) {
		// a browser suite (a Playwright worker has no VITEST) serves its bodies to the whole app: they are what Go could send
		if (!process.env.VITEST)
			throw new Error(
				'fake(): lenient is for unit tests only; a browser suite body must pass its schema'
			);
		return value as z.output<S>;
	}
	const parsed = schema.safeParse(value);
	if (!parsed.success)
		throw new Error(`fake(): the value does not pass its schema\n${z.prettifyError(parsed.error)}`);
	return value as z.output<S>;
}
