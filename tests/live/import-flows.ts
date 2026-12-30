/**
 * The bulk import steps the import live specs share (imports, inbox, completeness, import-impersonation): a company
 * Administrator made for the run and signed in on a browser of their own, the chunks sent to Go's bulk endpoints
 * through the BFF (`/api/v1/...`, the page's CSRF header and context fingerprint), a v1 workbook built in memory for
 * Settings → Import a workbook, and the import log read back. Go's contract is `internal/common/bulkimport` (cited
 * from leadkart-go conf/main 05970927): a dry run judges and writes nothing, a commit
 * needs an X-Command-Id, and every record is named `live-<run>-<what>`. Nothing is ever deleted.
 */
import { randomUUID } from 'node:crypto';
import { utils, write } from 'xlsx';
import {
	expect,
	type Browser,
	type BrowserContext,
	type Page,
	type Response
} from '@playwright/test';
import {
	BulkLandingAnswer,
	type ImportLogEntry,
	ListImportsResponse
} from '../../src/lib/api/generated/openapi-zod.ts';
import {
	KIND_ORDER,
	SHEET_ORDER,
	WORKBOOK_SHEETS,
	kindRoute,
	sheetHeaders,
	type WorkbookKindKey,
	type WorkbookSheetKey
} from '../../src/lib/features/imports/workbook/workbook-sheets.ts';
import { answered, retryOptions, type Api, type ApiAnswer, type Method } from './api.ts';
import {
	LIVE_USER_CHOSEN_PASSWORD,
	LIVE_USER_PASSWORD,
	liveApi,
	liveEmail
} from './live-spec-actions.ts';
import { addMember, changeMemberRole, firstSignIn, scopeFingerprint, signedOut } from './flows.ts';

export type LandingAnswer = ReturnType<typeof BulkLandingAnswer.parse>;
export type LogLine = ReturnType<typeof ImportLogEntry.parse>;

/** A company member the suite makes: an email of the run, and the name the app shows. */
export interface Member {
	email: string;
	first: string;
	last: string;
}

/** The run's Administrator of a spec file (`what` keeps the files' people apart). */
export const companyAdmin = (what: string, last: string): Member => ({
	email: liveEmail(what),
	first: 'Live',
	last
});

/**
 * Inside the company (the staff page of `asOwnPersonInCompany`): add `m` and assign the company's Administrator role.
 * Go's `tenant.admin` implies every import permission and `home.data_completeness.view` (leadkart-go
 * internal/identity/domain/authority/admin_tier.go:46-49).
 */
export async function addCompanyAdmin(page: Page, m: Member): Promise<void> {
	await addMember(page, { ...m, password: LIVE_USER_PASSWORD });
	const roles = await changeMemberRole(page, m.email, 'Administrator', 'Assign');
	await expect(page.getByText('Role assigned')).toBeVisible();
	await roles.getByRole('button', { name: 'Done' }).click();
}

/** `m`'s own browser, signed in through the form (their first sign-in sets the suite's chosen password). */
export async function signInAsMember(
	browser: Browser,
	baseURL: string,
	m: Member
): Promise<BrowserContext> {
	const context = await signedOut(browser, baseURL);
	const page = await context.newPage();
	await firstSignIn(page, m.email, LIVE_USER_PASSWORD, LIVE_USER_CHOSEN_PASSWORD);
	await page.close();
	return context;
}

/** A signed-in page and the context fingerprint its own calls carry (read off its Team list's request). */
export interface Caller {
	page: Page;
	fingerprint: string;
}

/** The member's calls from `page`: the fingerprint is read once, on their Team page. */
export async function callerOf(page: Page): Promise<Caller> {
	return { page, fingerprint: await scopeFingerprint(page, '/settings/users') };
}

/** The caller's API through the BFF; `headers` go with every call (a commit's X-Command-Id). */
export const apiOf = (caller: Caller, headers: Readonly<Record<string, string>> = {}): Api =>
	liveApi(caller.page, caller.fingerprint, headers);

/**
 * One call whatever it answers, a 429 waited out first: Go's import budget is the company's (30 a minute, burst 60,
 * `bulkimport.Spend`), shared by every import file of the run.
 */
export async function sent(
	api: Api,
	method: Method,
	path: string,
	body?: unknown
): Promise<ApiAnswer> {
	const opts = retryOptions();
	let answer = await api(method, path, body);
	for (let i = 1; i < opts.attempts && answer.status === 429; i++) {
		await opts.sleep(Math.min((answer.retryAfterSeconds ?? 1) * 1000, 10_000));
		answer = await api(method, path, body);
	}
	return answer;
}

/** A workbook kind's bulk endpoint through the BFF (`/api/v1/...`). */
export const bulkPath = (kind: WorkbookKindKey): string => `/api${kindRoute(kind).path}`;

/** The team import's endpoint (leadkart-go internal/identity/ports/http.go:226). */
export const USERS_BULK = '/api/v1/users/bulk';

/** One chunk of a sheet: the file it came from, its rows, and on a dry run the keys an earlier sheet will land. */
export interface Chunk {
	file: string;
	rows: readonly object[];
	importId?: string;
	/** Whether this is the import's last chunk (default: it is); a chunk before the last leaves the import running. */
	last?: boolean;
	assume?: Partial<Record<WorkbookKindKey, string[]>>;
}

/** The bulk request (leadkart-go internal/common/bulkimport/landing.go `LandingRequest`): one chunk (the last unless `c.last` says otherwise). */
export const chunkBody = (dryRun: boolean, c: Chunk): Record<string, unknown> => ({
	dry_run: dryRun,
	...(c.importId === undefined ? {} : { import_id: c.importId }),
	file_name: c.file,
	last_chunk: c.last ?? true,
	...(c.assume === undefined ? {} : { assume_keys: c.assume }),
	rows: c.rows
});

/** A dry run: Go judges every row and writes nothing; with no import id it mints one (landing.go:169-171). */
export async function dryRun(
	caller: Caller,
	kind: WorkbookKindKey,
	c: Chunk
): Promise<LandingAnswer> {
	const answer = await answered(
		apiOf(caller),
		'POST',
		bulkPath(kind),
		chunkBody(true, c),
		retryOptions()
	);
	return BulkLandingAnswer.parse(answer.body);
}

/** A commit of the dry run's import, under a command id of its own (a commit without one is refused). */
export async function commit(
	caller: Caller,
	kind: WorkbookKindKey,
	c: Chunk & { importId: string }
): Promise<LandingAnswer> {
	const api = apiOf(caller, { 'x-command-id': randomUUID() });
	const answer = BulkLandingAnswer.parse(
		(await answered(api, 'POST', bulkPath(kind), chunkBody(false, c), retryOptions())).body
	);
	expect(answer.import_id).toBe(c.importId);
	return answer;
}

/** A sheet as the importer lands it: its dry run, then the commit of the same import. */
export async function landSheet(
	caller: Caller,
	kind: WorkbookKindKey,
	c: Chunk
): Promise<LandingAnswer> {
	const checked = await dryRun(caller, kind, c);
	return commit(caller, kind, { ...c, importId: checked.import_id });
}

/** The answer's one row (a chunk of one row, or the row at `index`). */
export function rowOf(answer: LandingAnswer, index = 0): LandingAnswer['results'][number] {
	const row = answer.results.find((r) => r.index === index);
	if (!row) throw new Error(`no row ${index} in the answer`);
	return row;
}

/** What a commit's rows became, as the run table counts them. */
export function tally(
	answer: LandingAnswer
): Record<'created' | 'incomplete' | 'already_there' | 'to_fix', number> {
	const out = { created: 0, incomplete: 0, already_there: 0, to_fix: 0 };
	for (const r of answer.results) out[r.state]++;
	return out;
}

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/**
 * A v1 workbook (its Read me says "Workbook version" 1, which the importer requires) holding `sheets` in link order,
 * each under its v1 headers; a row's member the sheet has no value for is an empty cell.
 */
export function workbookFile(
	name: string,
	sheets: Partial<Record<WorkbookSheetKey, readonly Readonly<Record<string, unknown>>[]>>
): { name: string; mimeType: string; buffer: Buffer } {
	const wb = utils.book_new();
	utils.book_append_sheet(wb, utils.aoa_to_sheet([['Workbook version', 1]]), 'Read me');
	for (const key of SHEET_ORDER) {
		const rows = sheets[key];
		if (!rows) continue;
		const sheet = WORKBOOK_SHEETS[key];
		const cells = rows.map((r) => sheet.columns.map((c) => String(r[c.member] ?? '')));
		utils.book_append_sheet(wb, utils.aoa_to_sheet([sheetHeaders(sheet), ...cells]), sheet.sheet);
	}
	return {
		name,
		mimeType: XLSX_MIME,
		buffer: write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer
	};
}

const KIND_OF_PATH = new Map(KIND_ORDER.map((kind) => [bulkPath(kind), kind]));

/**
 * Settings → Import a workbook, already open on `page`: upload `file`, Import, and wait for Done. Resolves with Go's
 * answer to each sheet's commit, read off the page's own calls (the web lands every dry run, then every commit).
 */
export async function importWorkbook(
	page: Page,
	file: ReturnType<typeof workbookFile>
): Promise<Map<WorkbookKindKey, LandingAnswer>> {
	const commits = new Map<WorkbookKindKey, LandingAnswer>();
	const reads: Promise<void>[] = [];
	const onResponse = (r: Response) => {
		const kind = KIND_OF_PATH.get(new URL(r.url()).pathname);
		if (!kind || r.request().method() !== 'POST' || r.status() !== 200) return;
		if ((r.request().postDataJSON() as { dry_run?: boolean }).dry_run) return;
		reads.push(
			r.json().then((body: unknown) => {
				commits.set(kind, BulkLandingAnswer.parse(body));
			})
		);
	};
	page.on('response', onResponse);
	try {
		await page.locator('input[type="file"]').setInputFiles(file);
		await page.getByRole('button', { name: 'Import', exact: true }).click();
		await expect(page.getByRole('button', { name: 'Download the result' })).toBeVisible({
			timeout: 45_000
		});
		await Promise.all(reads);
	} finally {
		page.off('response', onResponse);
	}
	return commits;
}

/**
 * The import log's line of `importId` (`GET /v1/imports?kind=`, newest first), once it reads as `expected`: the log
 * is written from each chunk's event, so a line may lag its commit a moment.
 */
export async function logLine(
	api: Api,
	kind: LogLine['kind'],
	importId: string,
	expected: Partial<LogLine>
): Promise<LogLine> {
	let line: LogLine | undefined;
	await expect
		.poll(
			async () => {
				const answer = await sent(api, 'GET', `/api/v1/imports?kind=${kind}&page_size=50`);
				if (answer.status !== 200) return { status: answer.status };
				line = ListImportsResponse.parse(answer.body).imports.find((e) => e.id === importId);
				return line;
			},
			{ message: `the import log's line of ${kind} ${importId}`, timeout: 20_000 }
		)
		.toMatchObject(expected);
	return line!;
}
