/**
 * The "Reports to" target of a team import (a manager written by name, not by email): what is typed finds the people
 * of the file (by name) and the company's members (Go's directory search, everyone who has not left: a switched-off
 * member can be a manager). An option's value is the person's email, which is what the row sends. Same shape as the
 * directory picker, so the Values step's Combobox binds it. Call it while a component initialises (it creates a query).
 */
import { searchReady } from '#lib/utils/search-text.ts';
import { createDirectoryPicker } from './directory-picker.svelte.ts';
import { memberFilterOptions } from './view-models-lifecycle';

/** One row of the file as field values (`first_name`, `last_name`, `email`…). */
type FileRow = Readonly<Record<string, string>>;

/** The most file rows one search lists: the members follow them. */
const MAX_FILE_HITS = 10;

/** The file's people whose name holds `typed` (case-insensitive), each once by email, as options. */
export function fileManagerOptions(
	rows: readonly FileRow[],
	typed: string
): Array<{ value: string; label: string }> {
	const needle = typed.trim().toLowerCase();
	const options: Array<{ value: string; label: string }> = [];
	for (const row of rows) {
		const email = (row.email ?? '').trim();
		const name = [row.first_name, row.last_name]
			.map((part) => (part ?? '').trim())
			.filter(Boolean)
			.join(' ');
		const key = email.toLowerCase();
		if (!email || !name || !name.toLowerCase().includes(needle)) continue;
		// at most ten options: a scan of them is cheaper than a set
		if (options.some((option) => option.value.toLowerCase() === key)) continue;
		options.push({ value: email, label: `${name} · in this file` });
		if (options.length === MAX_FILE_HITS) break;
	}
	return options;
}

export function createImportManagerPicker(file: () => readonly FileRow[]) {
	const directory = createDirectoryPicker(() => ({
		status: 'all',
		keep: (m) => m.status !== 'left'
	}));
	let typed = $state('');
	const inFile = $derived(searchReady(typed) ? fileManagerOptions(file(), typed) : []);
	const options = $derived.by(() => {
		// the file's few matches (ten at most) win over the same address in the directory
		const taken = (email: string) =>
			inFile.some((o) => o.value.toLowerCase() === email.toLowerCase());
		const labels = memberFilterOptions(directory.hits);
		const members = directory.hits.flatMap((m, i) =>
			taken(m.email)
				? []
				: [{ value: m.email, label: `${labels[i]?.label ?? m.email} · ${m.email}` }]
		);
		// the directory's own line about more matches travels with its members
		return [...inFile, ...members, ...directory.options.filter((o) => o.disabled)];
	});
	return {
		setQuery(q: string): void {
			typed = q;
			directory.setQuery(q);
		},
		get hits(): unknown[] {
			return directory.hits;
		},
		get options() {
			return options;
		},
		get loading() {
			return directory.loading;
		},
		get failed() {
			return directory.failed;
		},
		get emptyState() {
			return directory.emptyState;
		}
	};
}
