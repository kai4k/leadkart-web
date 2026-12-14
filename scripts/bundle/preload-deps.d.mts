import type { Plugin } from 'vite';

export type OutputFile = { type: 'chunk'; imports: string[] } | { type: 'asset' };
export type OutputBundle = Record<string, OutputFile>;

export function withoutLoadedDeps(
	filename: string,
	deps: string[],
	hostId: string,
	bundle: OutputBundle | undefined
): string[];

export function preloadWhatIsMissing(): {
	plugin: Plugin;
	resolveDependencies: (
		filename: string,
		deps: string[],
		context: { hostId: string; hostType: 'html' | 'js' }
	) => string[];
};
