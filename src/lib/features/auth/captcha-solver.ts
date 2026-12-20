/**
 * The sign-in captcha's proof of work (ADR 0093): solved in workers so typing never stalls, and written as
 * altcha-lib-go reads it (`Payload`: base64 JSON of the challenge as Go issued it and the solution).
 */
import { solveChallengeWorkers, type Challenge, type Solution } from 'altcha-lib';
import type { CaptchaChallengeDto } from './types';

const MAX_WORKERS = 4;
const SOLVE_TIMEOUT_MS = 30_000;

export function encodeCaptcha(challenge: CaptchaChallengeDto, solution: Solution): string {
	// every field of a challenge is ASCII (hex, numbers, the algorithm name)
	return btoa(JSON.stringify({ challenge, solution }));
}

/** Aborting `controller` terminates the workers; the answer is then null. */
export function solveInWorkers(
	challenge: CaptchaChallengeDto,
	controller: AbortController
): Promise<Solution | null> {
	const workers: Worker[] = [];
	// the library only asks a worker to stop, which a hung one never reads
	const stopped = new Promise<null>((resolve) => {
		controller.signal.addEventListener('abort', () => {
			for (const worker of workers) worker.terminate();
			resolve(null);
		});
	});
	const solved = solveChallengeWorkers({
		challenge: challenge as Challenge,
		controller,
		concurrency: Math.min(navigator.hardwareConcurrency || 2, MAX_WORKERS),
		createWorker: () => {
			const worker = new Worker(new URL('./captcha.worker.ts', import.meta.url), {
				type: 'module'
			});
			workers.push(worker);
			return worker;
		},
		timeout: SOLVE_TIMEOUT_MS
	});
	return Promise.race([solved, stopped]);
}
