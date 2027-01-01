/**
 * `scripts/openapi/generate-zod.mjs` on a tiny spec: how a schema becomes Zod, what gets a pure mark (an unmarked
 * call keeps the schema and all it names in a bundle), the module per schema and per tag, and what it refuses.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const P = '/*#__PURE__*/ ';

const OPERATIONS = `
  /api/v1/b/{bId}:
    get:
      tags: [Permission Requests]
      x-impersonation-refused: true
      responses:
        '200':
          content:
            application/json:
              schema: { $ref: '#/components/schemas/Order' }
  /api/v1/a:
    delete:
      tags: [Other]
      responses:
        '204': { description: gone }
    get:
      tags: [Other]
      deprecated: true
      responses:
        '204': { description: gone }
`;

// Order names Kind before Kind is declared: the dependency must come out first.
const SCHEMAS = `
    Order:
      type: object
      required: [id, kind, note, both]
      properties:
        id: { type: string, format: uuid }
        kind: { $ref: '#/components/schemas/Kind' }
        note: { type: string, nullable: true }
        memo: { type: [string, 'null'], maxLength: 5 }
        qty: { type: integer, minimum: 1, default: 2 }
        both:
          allOf:
            - $ref: '#/components/schemas/Base'
            - type: object
              additionalProperties: false
              properties:
                tags: { type: array, items: { type: string, maxLength: 3 } }
    Kind: { type: string, enum: [a, b] }
    Base: { type: object, additionalProperties: { type: boolean } }
`;

let dir: string | undefined;
afterEach(() => {
	if (dir) rmSync(dir, { recursive: true, force: true });
	dir = undefined;
});

function generate({ operations = OPERATIONS, schemas = SCHEMAS } = {}) {
	dir = mkdtempSync(join(tmpdir(), 'lk-zod-'));
	const spec = join(dir, 'openapi.yaml');
	writeFileSync(
		spec,
		`openapi: 3.0.0\npaths:${operations}components:\n  schemas:${schemas || ' {}\n'}`
	);
	const r = spawnSync(process.execPath, ['scripts/openapi/generate-zod.mjs', spec], {
		encoding: 'utf8'
	});
	const read = (f: string) => readFileSync(join(dir!, f), 'utf8');
	return { status: r.status, stderr: r.stderr, out: dir, read };
}

const initialiser = (module: string) => /^export const \w+ = (.*);$/m.exec(module)?.[1];

describe('generate-zod', () => {
	it('writes required, optional, nullable, enum and allOf, every call chain marked pure once', () => {
		const { status, stderr, read } = generate();
		expect(stderr).toBe('');
		expect(status).toBe(0);
		const s = (call: string) => `${P}z.${call}`;
		expect(initialiser(read('contract/schema/Kind.ts'))).toBe(s('enum(["a", "b"])'));
		expect(initialiser(read('contract/schema/Order.ts'))).toBe(
			s(
				'object({ ' +
					`id: ${s('string().uuid()')}, ` +
					'kind: Kind, ' +
					`note: ${s('string().nullable()')}, ` +
					`memo: ${s(`union([${s('string()')}, ${s('null()')}]).optional()`)}, ` +
					`qty: ${s('number().int().gte(1).optional().default(2)')}, ` +
					`both: ${P}Base.and(${s(
						`object({ tags: ${s(`array(${s('string().max(3)')})`)} }).partial()`
					)}) ` +
					'}).passthrough()'
			)
		);
		expect(initialiser(read('contract/schema/Base.ts'))).toBe(
			s(`record(${s('string()')}, ${s('boolean()')})`)
		);
	});

	it('declares a $ref dependency first, and a schema module imports only what it names', () => {
		const { read } = generate();
		const whole = read('openapi-zod.ts');
		expect(whole.indexOf('./contract/schema/Kind')).toBeLessThan(
			whole.indexOf('./contract/schema/Order')
		);
		expect(
			read('contract/schema/Order.ts')
				.split('\n')
				.filter((l) => l.startsWith('import '))
		).toEqual([
			'import { z } from "zod";',
			'import { Base } from "./Base";',
			'import { Kind } from "./Kind";'
		]);
	});

	it('writes the endpoint table by path, a kebab-case module per tag and the refused operations', () => {
		const { out, read } = generate();
		const whole = read('openapi-zod.ts');
		expect(whole).toContain(
			'{ method: "delete", path: "/api/v1/a", response: /*#__PURE__*/ z.void() },\n' +
				'\t{ method: "get", path: "/api/v1/b/:bId", response: Order },'
		);
		expect(whole).not.toContain('method: "get", path: "/api/v1/a"');
		expect(readdirSync(join(out, 'contract')).sort()).toEqual([
			// `Other` reaches no schema, so it has no module
			'permission-requests.ts',
			'schema'
		]);
		expect(read('contract/permission-requests.ts')).toContain(
			'export { Kind } from "./schema/Kind";'
		);
		expect(read('impersonation-refused.ts')).toContain(
			'IMPERSONATION_REFUSED: ReadonlySet<Operation> = new Set<Operation>(["GET /v1/b/{bId}"])'
		);
	});

	it.each([
		['a tag that makes no module name', 'module name', { tag: '"***"' }],
		['a tag that takes the schema folder', 'collide', { tag: 'Schema' }],
		['two tags on one operation', 'has 2 tags', { tag: 'One, Two' }]
	])('fails %s', (_, message, { tag }) => {
		const { status, stderr } = generate({
			operations: OPERATIONS.replace('Permission Requests', tag)
		});
		expect(status).toBe(1);
		expect(stderr).toContain(message);
	});

	it('fails names differing only in case, and a spec that refuses no operation', () => {
		const clash = generate({ schemas: `${SCHEMAS}    kind: { type: string }\n` });
		expect(clash.stderr).toContain('differ only in case');
		expect(clash.status).toBe(1);
		const open = generate({
			operations: OPERATIONS.replace('x-impersonation-refused: true', 'summary: x')
		});
		expect(open.stderr).toContain('x-impersonation-refused');
		expect(open.status).toBe(1);
	});
});
