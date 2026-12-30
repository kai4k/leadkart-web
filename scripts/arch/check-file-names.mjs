#!/usr/bin/env node
/**
 * A file name read on its own says what is in the file. This catches the banned
 * words and the names an audit found vague; it cannot judge whether a new name is meaningful.
 */
import { execFileSync } from 'node:child_process';

// Words that name no content, anywhere in a name.
const WORD = /(^|[-_.])(helpers?|utils?|misc|extra|stuff)([-_.]|$)/i;
// Whole names that are vague or mislead when read alone.
const NAMES = new Set(
	`app server register requests offers spec account staff panel leaver followups applications
	request-schema rows values taken reasons chunks columns templates kind land plan route pages sheets
	raw result refusal validate sides codec legacy storage sync store session-look drill meter period
	filters advance stock catalogue source cache categories calls search status settle bulk routeTitle
	client errors export go http Widget LeadDepth _actions company state fixtures fixture factories support`.split(
		/\s+/
	)
);
// Names a framework or tool fixes.
const FIXED = new Set(['server.ts', 'src/app.d.ts']);

const files = execFileSync(
	'git',
	['ls-files', '-co', '--exclude-standard', 'src', 'scripts', 'tests'],
	{
		encoding: 'utf8'
	}
)
	.split('\n')
	.filter((f) => /\.(ts|js|mjs|svelte)$/.test(f) && !f.includes('/generated/') && !FIXED.has(f));

const vague = files.filter((f) => {
	const stem = f
		.split('/')
		.pop()
		.replace(/(\.d)?\.(ts|js|mjs|mts|svelte)$/, '')
		.replace(/\.(test|spec|svelte|live)(?=\.|$)/g, '');
	return NAMES.has(stem) || WORD.test(stem);
});

if (vague.length) {
	console.error(`check-file-names: ${vague.length} file name(s) do not say what the file holds:`);
	for (const f of vague) console.error(`  ${f}`);
	process.exit(1);
}
console.log('check-file-names: ok');
