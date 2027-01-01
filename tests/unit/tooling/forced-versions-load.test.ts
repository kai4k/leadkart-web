// @vitest-environment node
// package.json overrides hold one version of each package, which can hand a parent a version it was not
// written for. These load each such pair the way the parent does, on paths no other gate runs.
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const from = (parent: string) => createRequire(resolve('node_modules', parent, 'package.json'));

describe('overridden dependencies load in their parents', () => {
	it('chalk colours text (used by dependency-cruiser for its errors)', () => {
		const chalk = from('tsconfig-paths-webpack-plugin')('chalk');
		expect(new chalk.Instance({ level: 1 }).red('x')).toBe('\u001b[31mx\u001b[39m');
	});

	it('enquirer gets a callable strip-ansi', () => {
		const stripAnsi = from('enquirer')('strip-ansi');
		expect(stripAnsi('\u001b[31mx\u001b[39m')).toBe('x');
	});

	it('the OpenAPI generator parses YAML', () => {
		const core = from('openapi-typesafe')('@redocly/openapi-core/lib/js-yaml');
		expect(core.parseYaml('a: 1')).toEqual({ a: 1 });
	});

	it('stylelint can still read a YAML config', () => {
		expect(from('cosmiconfig')('js-yaml').load('a: 1')).toEqual({ a: 1 });
	});

	it('cliui and wrap-ansi still lay out text', async () => {
		const { default: cliui } = await import(from('yargs').resolve('cliui'));
		const ui = cliui({ width: 8 });
		ui.div('hello world');
		expect(ui.toString()).toContain('hello');
		const { default: wrapAnsi } = await import(from('cliui').resolve('wrap-ansi'));
		expect(wrapAnsi('\u001b[31mhello world\u001b[39m', 5)).toContain('\n');
	});
});
