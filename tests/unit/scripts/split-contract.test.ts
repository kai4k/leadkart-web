/**
 * `scripts/split-contract.mjs` on a fixture shaped like the stripped generator output: a tag becomes a kebab-case
 * module, a string or regex literal never hides or invents a schema reference (the code is parsed, not scanned), and
 * every module is a tag's (there is no catch-all module).
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const ZOD = `/** header */
import { z } from "zod";
export const B = /*#__PURE__*/ z.string();
export const A = /*#__PURE__*/ z.object({ b: B, code: z.string().regex(/^"C'\\//), note: z.string().default("C") });
export const C = /*#__PURE__*/ z.number();

export const schemas = { B, A, C };

/** One operation in api/openapi.yaml. */
export interface GeneratedEndpoint {
	method: string;
	path: string;
	response: unknown;
}

export const endpoints: readonly GeneratedEndpoint[] = [
	{
		method: "get",
		path: "/api/v1/a",
		response: A,
	},
	{
		method: "get",
		path: "/api/v1/c",
		response: C,
	},
];
`;

const spec = (aTag: string) => `openapi: 3.0.0
paths:
  /api/v1/a:
    get:
      tags: [${aTag}]
      x-impersonation-refused: true
      responses:
        '200':
          content:
            application/json:
              schema: { $ref: '#/components/schemas/A' }
  /api/v1/c:
    get:
      tags: [Other]
      responses:
        '200':
          content:
            application/json:
              schema: { $ref: '#/components/schemas/C' }
components:
  schemas:
    A: { type: object }
    B: { type: string }
    C: { type: number }
`;

let dir: string | undefined;
afterEach(() => {
	if (dir) rmSync(dir, { recursive: true, force: true });
	dir = undefined;
});

function split(aTag: string) {
	dir = mkdtempSync(join(tmpdir(), 'lk-split-'));
	writeFileSync(join(dir, 'openapi-zod.ts'), ZOD);
	writeFileSync(join(dir, 'openapi.yaml'), spec(aTag));
	const r = spawnSync(
		process.execPath,
		['scripts/split-contract.mjs', join(dir, 'openapi-zod.ts'), join(dir, 'openapi.yaml')],
		{ encoding: 'utf8' }
	);
	const contract = join(dir, 'contract');
	const read = (f: string) => readFileSync(join(contract, f), 'utf8');
	return { status: r.status, stderr: r.stderr, contract, read };
}

describe('split-contract', () => {
	it('names a tag module in kebab case and writes no catch-all module', () => {
		const { status, contract, read } = split('Permission Requests');
		expect(status).toBe(0);
		expect(readdirSync(contract).sort()).toEqual(['other.ts', 'permission-requests.ts', 'schema']);
		expect(existsSync(join(contract, 'common.ts'))).toBe(false);
		expect(read('permission-requests.ts')).toContain('export { A } from "./schema/A";');
		expect(read('permission-requests.ts')).toContain('export { B } from "./schema/B";');
		expect(read('other.ts')).toContain('export { C } from "./schema/C";');
		expect(read('../impersonation-refused.ts')).toContain(
			'IMPERSONATION_REFUSED: ReadonlySet<Operation> = new Set<Operation>(["GET /v1/a"])'
		);
	});

	it('reads references from the code: a regex or string literal naming a schema is not one', () => {
		const { status, read } = split('Leads');
		expect(status).toBe(0);
		const imports = read('schema/A.ts')
			.split('\n')
			.filter((l) => l.startsWith('import '));
		expect(imports).toEqual(['import { z } from "zod";', 'import { B } from "./B";']);
	});

	it('fails a tag that makes no module name, or one that would collide with the schema folder', () => {
		expect(split('"***"').status).toBe(1);
		const clash = split('Schema');
		expect(clash.status).toBe(1);
		expect(clash.stderr).toContain('collide');
	});
});
