/** One worker of the sign-in captcha's proof of work, on the browser's own PBKDF2 (`crypto.subtle`). */
import { handler } from 'altcha-lib/workers/shared';
import { deriveKey } from 'altcha-lib/algorithms/web/pbkdf2';

handler({ deriveKey });
