/**
 * The oxlint import bans and type-aware rules fire. A `no-restricted-imports` pattern that starts with `#` was a
 * gitignore COMMENT and matched nothing (both layering rules were dead that way), so each ban has a probe
 * that must be flagged, and a legal import that must not be. The probes are linted in a throwaway copy of
 * `.oxlintrc.json`, so no probe file is ever written into src/.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const config = JSON.parse(readFileSync('.oxlintrc.json', 'utf8')) as Record<string, unknown>;
const OXLINT = resolve('node_modules/oxlint/bin/oxlint');

/** Where a probe lives by default: a component folder, where every ban applies. */
const HOST = 'src/lib/components/ui/probe.ts';

function lint(code: string, path = HOST, { typeAware = false } = {}): string {
	const dir = mkdtempSync(join(tmpdir(), 'lk-oxlint-'));
	try {
		const files: Record<string, string> = {
			'.oxlintrc.json': JSON.stringify({ ...config, options: typeAware ? config.options : {} }),
			'tsconfig.json': JSON.stringify({ compilerOptions: { strict: true }, include: ['src'] }),
			[path]: code
		};
		for (const [file, text] of Object.entries(files)) {
			mkdirSync(dirname(join(dir, file)), { recursive: true });
			writeFileSync(join(dir, file), text);
		}
		const run = spawnSync(process.execPath, [OXLINT, '-f', 'json'], {
			cwd: dir,
			encoding: 'utf8'
		});
		expect(run.stdout + run.stderr, 'oxlint must have run').not.toMatch(/Failed to|not found/);
		return run.stdout;
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
}

describe('oxlint import bans', () => {
	it('a component importing the API client directly is flagged', () => {
		const found = lint(
			"import { apiClient } from '#lib/api/bff-client.ts';\nexport const x = apiClient;\n"
		);
		expect(found).toContain('must not import #lib/api/bff-client');
	});

	it('a deep import into feature internals is flagged', () => {
		const found = lint(
			"import Row from '#lib/features/auth/components/SessionsList.svelte';\nexport const x = Row;\n"
		);
		expect(found).toContain('Deep imports into feature internals');
	});

	it.each([
		"import * as people from '#lib/features/operator/people/index.ts';\nexport const x = people;\n",
		"import { ImpersonateModal } from '#lib/features/operator/impersonation/operator-impersonation-screens.ts';\nexport const x = ImpersonateModal;\n",
		"import * as auth from '#lib/features/auth/index.ts';\nexport const x = auth;\n",
		"import { TenantDto } from '#lib/api/generated/contract/tenants.ts';\nimport type { components } from '#lib/api/generated/index.ts';\nexport const x: components | undefined = TenantDto ? undefined : undefined;\n"
	])('a legal import is not flagged: %s', (code) => {
		expect(lint(code)).not.toContain('no-restricted-imports');
	});

	// one import path per generated schema, so an editor's auto-import fails at once
	it.each([
		"import { TenantDto } from '#lib/api/generated/openapi-zod.ts';",
		"import { TenantDto } from '../../api/generated/openapi-zod';",
		"import { TenantDto } from '#lib/api/generated/contract/schema/TenantDto.ts';",
		"import { schemas } from '#lib/api/generated/index.ts';",
		"import { schemas } from '#lib/api/generated';",
		"export { TenantDto } from '#lib/api/generated/openapi-zod.ts';"
	])('a schema read past its tag module is flagged: %s', (line) => {
		expect(lint(`${line}\nexport {};\n`)).toContain('its tag module');
	});

	it('a banned package is flagged in a unit test, where deep feature imports are legal', () => {
		const found = lint(
			"import { page } from '$app/stores';\nimport Row from '#lib/features/auth/components/SessionsList.svelte';\nexport const x = [page, Row];\n",
			'tests/unit/probe.test.ts'
		);
		expect(found).toContain('$app/state');
		expect(found).not.toContain('Deep imports');
	});

	it('a direct fetch is flagged in a component and legal in a gateway', () => {
		const code = "export const x = () => fetch('/x');\n";
		expect(lint(code)).toContain('Direct fetch()');
		expect(lint(code, 'src/lib/features/auth/api.ts')).not.toContain('Direct fetch()');
	});

	it('type-aware rules run, in .svelte.ts modules too', () => {
		const found = lint(
			'export function f() { Promise.resolve(1); }\n',
			'src/lib/hooks/probe.svelte.ts',
			{ typeAware: true }
		);
		expect(found).toContain('no-floating-promises');
	});
});
