/**
 * A string that matches a regular expression, for a `z.string().regex()` Go declares without a field-name generator.
 * Covers the subset Go's patterns use: anchors, literals, escapes (`\d \w \s` and escaped punctuation), classes with
 * ranges and negation, groups (capturing and `(?:`), alternation, and the quantifiers `? * + {n} {n,} {n,m}`.
 * Anything else (lookaround, back-references) throws, naming the pattern, so a new Go pattern is noticed, not faked.
 */

type Pick = (min: number, max: number) => number;
type Atom = { set: string } | { alts: Term[][] };
type Term = { atom: Atom; min: number; max: number };

const DIGIT = '0123456789';
const LOWER = 'abcdefghijklmnopqrstuvwxyz';
const WORD = `${LOWER}${LOWER.toUpperCase()}${DIGIT}_`;
const PRINTABLE = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');
/** An unbounded quantifier repeats at most this many times beyond its minimum. */
const SPREAD = 3;

function classEscape(c: string): string {
	if (c === 'd') return DIGIT;
	if (c === 'w') return WORD;
	if (c === 's') return ' ';
	return c;
}

function parse(src: string): Term[][] {
	let i = 0;
	const fail = (why: string): never => {
		throw new Error(`fake(): the pattern /${src}/ uses ${why}, which the generator does not cover`);
	};

	function alternatives(): Term[][] {
		const out = [sequence()];
		while (src[i] === '|') {
			i++;
			out.push(sequence());
		}
		return out;
	}

	function sequence(): Term[] {
		const terms: Term[] = [];
		while (i < src.length && src[i] !== '|' && src[i] !== ')') {
			const atom = readAtom();
			if (atom) terms.push({ atom, ...quantifier() });
		}
		return terms;
	}

	function readAtom(): Atom | null {
		const c = src[i++];
		if (c === '^' || c === '$') return null;
		if (c === '(') {
			if (src[i] === '?') {
				if (src[i + 1] !== ':') fail('a lookaround');
				i += 2;
			}
			const alts = alternatives();
			if (src[i++] !== ')') fail('an unclosed group');
			return { alts };
		}
		if (c === '[') return { set: charClass() };
		if (c === '\\') {
			const e = src[i++];
			if (/[1-9bB]/.test(e)) fail(`\\${e}`);
			return { set: classEscape(e) };
		}
		if (c === '.') return { set: WORD };
		return { set: c };
	}

	function charClass(): string {
		const negate = src[i] === '^';
		if (negate) i++;
		let chars = '';
		while (src[i] !== ']') {
			if (i >= src.length) fail('an unclosed class');
			let c = src[i++];
			if (c === '\\') {
				const e = classEscape(src[i++]);
				if (e.length > 1) {
					chars += e;
					continue;
				}
				c = e;
			}
			if (src[i] === '-' && src[i + 1] !== ']' && i + 1 < src.length) {
				let end = src[i + 1];
				i += 2;
				if (end === '\\') end = src[i++];
				for (let code = c.charCodeAt(0); code <= end.charCodeAt(0); code++)
					chars += String.fromCharCode(code);
			} else chars += c;
		}
		i++;
		return negate ? [...PRINTABLE].filter((ch) => !chars.includes(ch)).join('') : chars;
	}

	function quantifier(): { min: number; max: number } {
		const c = src[i];
		let q = { min: 1, max: 1 };
		if (c === '?') q = { min: 0, max: 1 };
		else if (c === '*') q = { min: 0, max: SPREAD };
		else if (c === '+') q = { min: 1, max: 1 + SPREAD };
		else if (c === '{') {
			const m = /^\{(\d+)(,(\d*))?\}/.exec(src.slice(i));
			if (!m) return q;
			const min = Number(m[1]);
			const max = m[2] === undefined ? min : m[3] === '' ? min + SPREAD : Number(m[3]);
			i += m[0].length;
			if (src[i] === '?') i++;
			return { min, max };
		} else return q;
		i++;
		if (src[i] === '?') i++;
		return q;
	}

	const out = alternatives();
	if (i < src.length) fail('an unbalanced `)`');
	return out;
}

function emit(alts: Term[][], pick: Pick): string {
	const terms = alts[pick(0, alts.length - 1)];
	let out = '';
	for (const { atom, min, max } of terms) {
		const times = pick(min, max);
		for (let k = 0; k < times; k++)
			out += 'set' in atom ? atom.set[pick(0, atom.set.length - 1)] : emit(atom.alts, pick);
	}
	return out;
}

/** A string matching `pattern`, its choices drawn from `pick` (an inclusive integer source). */
export function sampleRegex(pattern: RegExp, pick: Pick): string {
	if (pattern.flags.includes('i') || pattern.flags.includes('m'))
		throw new Error(`fake(): the pattern ${pattern} has flags the generator does not cover`);
	return emit(parse(pattern.source), pick);
}
