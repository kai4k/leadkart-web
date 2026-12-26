import {
	spawnBuiltServer,
	stopBuiltServer as stop,
	waitUntilUp as waitUp,
	type BuiltServer as Run
} from './helpers/built-server';
import { e2eServerEnv, expect, test } from './helpers/servers';
import { mockOrigin } from './helpers/worker-ports';

/**
 * PUBLIC_SITE_URL is substituted unescaped into src/app.html, so a value that is not exactly an origin must STOP the
 * server (in every environment: these cases run with NODE_ENV=test), naming the variable, and never reach an attribute.
 * Each case starts its own copy of the built server on a port of its own, watches the child, and waits for it to exit before
 * the next case. A clean origin is rendered as is; empty degrades to root-relative. No browser is used.
 */
test.skip(
	({ browserName }) => browserName !== 'chromium',
	'no browser is used: one project is enough'
);

/** The e2e server's environment with one PUBLIC_SITE_URL (helpers/built-server.ts starts and watches the copy). */
// ORIGIN is any origin: these cases only read pages, and the port is not known before the server listens
const spawnServer = (value: string): Run =>
	spawnBuiltServer({
		...e2eServerEnv('http://localhost', mockOrigin()),
		PUBLIC_SITE_URL: value
	});

const MALFORMED = [
	'"><script>alert(1)</script>',
	'https://a.example/"onload=alert(1)',
	'https://a.example/path',
	'https://user:pw@a.example',
	'//a.example',
	['java', 'script:alert(1)'].join(''),
	'https://a.example/'
];

test.describe('PUBLIC_SITE_URL at start-up and in the SSR link-preview tags', () => {
	// Each case starts (and its afterEach stops) its own copy on a port of its own: the cases run in any order, in any worker.
	let run: Run | undefined;
	test.afterEach(async () => {
		if (run) await stop(run);
		run = undefined;
	});

	for (const value of MALFORMED)
		test(`a malformed value stops the server and names the variable: ${value}`, async () => {
			run = spawnServer(value);
			const timeout = new Promise((r) => setTimeout(r, 15000, 'timeout'));
			const code = await Promise.race([run.exited, timeout]);
			expect(code, `the server did not exit:\n${run.output()}`).not.toBe('timeout');
			expect(code).not.toBe(0);
			expect(run.output()).toContain('PUBLIC_SITE_URL must be a bare origin');
			expect(run.output()).not.toContain('Listening on');
		});

	test('a clean origin is rendered as is', async () => {
		run = spawnServer('https://app.example.com');
		await waitUp(run);
		const html = await (await fetch(`http://localhost:${run.port}/signin`)).text();
		expect(html).toContain(
			'<meta property="og:image" content="https://app.example.com/og-image-light.png"'
		);
		expect(html).toContain(
			'<meta name="twitter:image" content="https://app.example.com/og-image-light.png"'
		);
		expect(html).not.toContain('og:url');
	});

	test('an empty value starts and renders root-relative image URLs', async () => {
		run = spawnServer('');
		await waitUp(run);
		const html = await (await fetch(`http://localhost:${run.port}/signin`)).text();
		expect(html).toContain('<meta property="og:image" content="/og-image-light.png"');
	});
});
