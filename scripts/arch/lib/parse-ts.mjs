// One parser process per Node process, started on the first parse.
import { API } from 'typescript/sync';

let api;

/**
 * The syntax tree of one piece of source, parents set. `scriptKind` defaults to what `fileName` says.
 * @param {string} fileName
 * @param {string} source
 * @param {import('typescript/ast').ScriptKind} [scriptKind]
 */
export function parseTs(fileName, source, scriptKind) {
	api ??= new API();
	const lease = api.createSourceFile(fileName, source, { scriptKind });
	const { sourceFile } = lease;
	lease.dispose();
	return sourceFile;
}
