/**
 * The BFF's log line: one JSON object per line on stdout (spec call 3), read by the log collector next to the edge's
 * and joined to Go's lines by the correlation id:
 *
 *   {"time":"…","level":"warn","msg":"upstream 5xx","correlation_id":"…","route":"…","upstream_status":502,…,"release":"1.4.0"}
 *
 * What a line may carry is a fixed set of keys (`LogFields`); anything else passed is dropped, so a cookie, a token,
 * a password, a code, a request body, a query string or a path can never be written by accident. The free-text
 * fields (`msg`, `error_message`, `stack`) are scrubbed of a Bearer token, a bare JWT, a session cookie, a query
 * string, an email address and a mobile number, and cut; a validation error's message is not written at all: a
 * schema's message can quote the offending value.
 */
import { stdout } from 'node:process';
import { config } from './config.ts';

export type LogLevel = 'info' | 'warn' | 'error';

/** The keys a line may carry, each with the one kind of value it holds. */
export interface LogFields {
	correlation_id?: string;
	/** A Kit route id (`/(app)/leads/[[id]]`), never a URL or a path. */
	route?: string;
	method?: string;
	status?: number;
	upstream_status?: number;
	duration_ms?: number;
	error_name?: string;
	error_message?: string;
	stack?: string;
	/** What reported the error: `client` for the browser's reports. */
	kind?: string;
	/** A browser report's own kind: `error`, `rejection` or `handle`. */
	client_kind?: string;
	/** The reference a page showed (a UUID), so a person's screenshot finds the line. */
	reference?: string;
	/** How many browser reports the global ceiling refused since the last line that said so. */
	suppressed?: number;
}

const ALLOWED: ReadonlySet<string> = new Set<keyof LogFields>([
	'correlation_id',
	'route',
	'method',
	'status',
	'upstream_status',
	'duration_ms',
	'error_name',
	'error_message',
	'stack',
	'kind',
	'client_kind',
	'reference',
	'suppressed'
]);

/** Errors whose message can quote the value that failed (an email included): only their name is written. */
const VALIDATION_ERRORS: ReadonlySet<string> = new Set([
	'ZodError',
	'ValidationError',
	'MissingFieldError',
	'SchemaError'
]);

const MAX_STACK = 4000;
const MAX_TEXT = 1000;

const SECRETS: ReadonlyArray<[RegExp, string]> = [
	[/Bearer\s+[\w.~+/-]+=*/gi, 'Bearer [redacted]'],
	[/((?:__Host-)?lk_[a-z0-9_]+)=[^;\s,]*/gi, '$1=[redacted]'],
	// a share-link token: whoever has it reads the document
	[/(\/(?:d|shared-documents)\/)[\w-]{20,}/g, '$1[redacted]'],
	// Go's known-browser token (F7), as a header and as a JSON field
	[/(x-device-token"?\s*[:=]\s*"?)[^\s",;}]+/gi, '$1[redacted]'],
	[/("?device_token"?\s*[:=]\s*"?)[^\s",;}]+/gi, '$1[redacted]'],
	// a bare JWT (header.payload.signature, base64url): a token that lost its "Bearer"
	[/\beyJ[\w-]+\.[\w-]+\.[\w-]*/g, '[jwt]'],
	// a query string after a URL or a path (`/api/v1/leads?search=…`): it carries what a person searched for
	[/\?[^\s#'"<>()?]*=[^\s#'"<>()]*/g, ''],
	[/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '[email]'],
	// an Indian mobile number, with or without +91 and one space or dash in the middle
	[/(?<!\d)(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g, '[phone]']
];

function scrub(text: string, max: number): string {
	let out = text;
	for (const [pattern, replacement] of SECRETS) out = out.replace(pattern, replacement);
	return out.length > max ? out.slice(0, max) : out;
}

/** A stack's frames only (`    at …`): the first lines repeat the error's message. */
function framesOnly(stack: string): string {
	return stack
		.split('\n')
		.filter((line) => /^\s+at\s/.test(line))
		.join('\n');
}

/** The release every line names: `WEB_RELEASE` (`dev` outside production), none while the config cannot be read. */
function release(): string | undefined {
	try {
		return config.release;
	} catch {
		return undefined;
	}
}

/** One line on stdout. Never throws: a log line that cannot be written is not worth a failed request. */
export function log(level: LogLevel, msg: string, fields: LogFields = {}): void {
	const line: Record<string, string | number | boolean> = {
		time: new Date().toISOString(),
		level,
		msg: scrub(msg, MAX_TEXT)
	};
	const validation = fields.error_name !== undefined && VALIDATION_ERRORS.has(fields.error_name);
	for (const [key, value] of Object.entries(fields) as Array<[string, unknown]>) {
		if (!ALLOWED.has(key) || value === undefined) continue;
		if (typeof value === 'number' || typeof value === 'boolean') {
			line[key] = value;
		} else if (typeof value === 'string') {
			if (key === 'error_message' && validation) continue;
			if (key === 'stack') line[key] = scrub(validation ? framesOnly(value) : value, MAX_STACK);
			else line[key] = scrub(value, MAX_TEXT);
		}
	}
	const named = release();
	if (named !== undefined) line.release = named;
	try {
		stdout.write(`${JSON.stringify(line)}\n`);
	} catch {
		// nowhere left to say it
	}
}

/** The fields of a caught value: its name, message and stack (cut to 4,000 characters); a non-error names its type. */
export function errorFields(
	err: unknown
): Pick<LogFields, 'error_name' | 'error_message' | 'stack'> {
	if (typeof err !== 'object' || err === null || !('name' in err)) {
		return { error_name: typeof err };
	}
	const { name, message, stack } = err as { name: unknown; message?: unknown; stack?: unknown };
	const errorName = typeof name === 'string' ? name : 'Error';
	return {
		error_name: errorName,
		...(typeof message === 'string' && !VALIDATION_ERRORS.has(errorName)
			? { error_message: message }
			: {}),
		...(typeof stack === 'string'
			? {
					stack: (VALIDATION_ERRORS.has(errorName) ? framesOnly(stack) : stack).slice(0, MAX_STACK)
				}
			: {})
	};
}
