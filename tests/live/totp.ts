/**
 * The authenticator of the live suite's people (RFC 6238, the defaults Go issues: SHA-1, six digits, 30 s). Go refuses
 * a step it has already accepted, so `nextTotp` never answers the same step twice for one secret: it waits for the
 * next boundary. No Playwright import.
 */
import { createHmac } from 'node:crypto';

const STEP_MS = 30_000;
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/** The last step answered per secret, in this process. */
const lastStep = new Map<string, number>();

function fromBase32(secret: string): Buffer {
	const bytes: number[] = [];
	let bits = 0;
	let value = 0;
	for (const char of secret.toUpperCase().replace(/[\s=]/g, '')) {
		const index = ALPHABET.indexOf(char);
		if (index < 0) throw new Error('the TOTP secret is not base32');
		value = ((value << 5) | index) & 0xffff;
		bits += 5;
		if (bits >= 8) {
			bits -= 8;
			bytes.push((value >> bits) & 0xff);
		}
	}
	return Buffer.from(bytes);
}

/** The code of one 30 s step. */
export function totpAt(secretBase32: string, step: number): string {
	const counter = Buffer.alloc(8);
	counter.writeBigUInt64BE(BigInt(step));
	const mac = createHmac('sha1', fromBase32(secretBase32)).update(counter).digest();
	const offset = mac[mac.length - 1]! & 0x0f;
	const value = mac.readUInt32BE(offset) & 0x7fffffff;
	return String(value % 1_000_000).padStart(6, '0');
}

/** The next code this process has not used for this secret, waiting for the next step when it has. */
export async function nextTotp(
	secretBase32: string,
	now: () => number = Date.now
): Promise<string> {
	const used = lastStep.get(secretBase32);
	let step = Math.floor(now() / STEP_MS);
	if (used !== undefined && step <= used) {
		step = used + 1;
		// claimed before the wait, so a second caller queues behind this one
		lastStep.set(secretBase32, step);
		const wait = step * STEP_MS - now();
		if (wait > 0) await new Promise<void>((resolve) => setTimeout(resolve, wait));
	} else lastStep.set(secretBase32, step);
	return totpAt(secretBase32, step);
}
