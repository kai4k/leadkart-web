/**
 * The two ESLint layering rules fire. A `no-restricted-imports` pattern that starts with `#` is a gitignore COMMENT and
 * matches nothing (both rules were dead that way once the imports moved to `#lib`), so each rule has a probe file that
 * must be flagged, and a legal operator sub-barrel import that must not be.
 */
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

// Only the rule under test runs, so the parser needs no type information: building the project's program took ~30 s.
const eslint = new ESLint({
	cwd: process.cwd(),
	ruleFilter: ({ ruleId }) => ruleId === 'no-restricted-imports',
	overrideConfig: { languageOptions: { parserOptions: { projectService: false, project: null } } }
});

/** Lints `code` AS IF it were an existing component file. */
const HOST = 'src/lib/components/ui/overlay-name.ts';

async function messages(_label: string, code: string) {
	const [result] = await eslint.lintText(code, { filePath: HOST });
	const parseErrors = result!.messages.filter((m) => m.ruleId === null);
	expect(parseErrors, 'the probe must parse, or "no finding" proves nothing').toEqual([]);
	return result!.messages.filter((m) => m.ruleId === 'no-restricted-imports');
}

describe('no-restricted-imports layering patterns', () => {
	it('a component importing the API client directly is flagged', async () => {
		const found = await messages(
			'src/lib/components/ui/__probe-client.ts',
			"import { apiClient } from '#lib/api/bff-client.ts';\nexport const x = apiClient;\n"
		);
		expect(found.map((m) => m.message).join('\n')).toContain('#lib/api/bff-client');
	});

	it('a deep import into feature internals is flagged', async () => {
		const found = await messages(
			'src/lib/components/ui/__probe-deep.ts',
			"import Row from '#lib/features/auth/components/SessionsList.svelte';\nexport const x = Row;\n"
		);
		expect(found.map((m) => m.message).join('\n')).toContain('Deep imports into feature internals');
	});

	it('an operator sub-barrel import (#lib/features/operator/<area>/index.ts) is legal', async () => {
		const found = await messages(
			'src/lib/components/ui/__probe-operator.ts',
			"import * as people from '#lib/features/operator/people/index.ts';\nexport const x = people;\n"
		);
		expect(found).toEqual([]);
	});

	it('an operator sub-feature app entry (#lib/features/operator/<area>/operator-<area>-screens.ts) is legal', async () => {
		const found = await messages(
			'src/lib/components/ui/__probe-operator-app.ts',
			"import { ImpersonateModal } from '#lib/features/operator/impersonation/operator-impersonation-screens.ts';\nexport const x = ImpersonateModal;\n"
		);
		expect(found).toEqual([]);
	});

	// M8 (shared diet review): one import path per generated schema, so an editor's auto-import fails at once
	it.each([
		"import { TenantDto } from '#lib/api/generated/openapi-zod.ts';",
		"import { TenantDto } from '../../api/generated/openapi-zod';",
		"import { TenantDto } from '#lib/api/generated/contract/schema/TenantDto.ts';",
		"import { schemas } from '#lib/api/generated/index.ts';",
		"import { schemas } from '#lib/api/generated';",
		"export { TenantDto } from '#lib/api/generated/openapi-zod.ts';"
	])('a schema read past its tag module is flagged: %s', async (line) => {
		const found = await messages(
			'src/lib/components/ui/__probe-contract.ts',
			`${line}\nexport {};\n`
		);
		expect(found.map((m) => m.message).join('\n')).toContain('its tag module');
	});

	it('a schema read from its tag module, or a type from the whole contract, is legal', async () => {
		const found = await messages(
			'src/lib/components/ui/__probe-contract-ok.ts',
			"import { TenantDto } from '#lib/api/generated/contract/tenants.ts';\nimport type { components } from '#lib/api/generated/index.ts';\nexport const x: components | undefined = TenantDto ? undefined : undefined;\n"
		);
		expect(found).toEqual([]);
	});

	it('a feature barrel import is legal', async () => {
		const found = await messages(
			'src/lib/components/ui/__probe-barrel.ts',
			"import * as auth from '#lib/features/auth/index.ts';\nexport const x = auth;\n"
		);
		expect(found).toEqual([]);
	});
});
