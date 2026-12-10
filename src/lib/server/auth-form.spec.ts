import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { keyByClientAddress } from './auth-form.ts';
import { createAuth, type Auth } from './auth-config.ts';
import type { Mailer } from './mail.ts';
import { tempDatabase } from './test/db.ts';

let t: ReturnType<typeof tempDatabase>;
let auth: Auth;

beforeEach(() => {
	t = tempDatabase();
	const mailer: Mailer = { send: async () => {} };
	auth = createAuth({
		db: t.db,
		secret: 'unit-test-secret-unit-test-secret-0123',
		baseURL: 'http://localhost:3000',
		mailer
	});
});
afterEach(() => t.close());

/**
 * One failed sign-in through /api/auth as it arrives behind nginx's `$proxy_add_x_forwarded_for`: the header the client
 * sent, then the visitor's address. The client address is the last entry, as adapter-node resolves it with
 * XFF_DEPTH=1. Returns the status.
 */
async function signInBehindProxy(visitor: string, forged?: string) {
	const request = new Request('http://localhost:3000/api/auth/sign-in/email', {
		method: 'POST',
		headers: {
			'content-type': 'application/json',
			origin: 'http://localhost:3000',
			'x-forwarded-for': forged ? `${forged}, ${visitor}` : visitor
		},
		body: JSON.stringify({ email: 'nobody@example.com', password: 'not-the-password' })
	});
	keyByClientAddress({ request, getClientAddress: () => visitor });
	return (await auth.handler(request)).status;
}

describe('the sign-in rate limit behind a proxy that appends to X-Forwarded-For', () => {
	it('keys a forged header on the visitor: no fresh key per forged value', async () => {
		for (const n of [1, 2, 3])
			expect(await signInBehindProxy('203.0.113.7', `198.51.100.${n}`)).toBe(401);
		expect(await signInBehindProxy('203.0.113.7', '198.51.100.4')).toBe(429);
	});

	it('never puts a visitor who forges the header in a key another visitor filled', async () => {
		for (const n of [1, 2, 3]) await signInBehindProxy('203.0.113.7', `198.51.100.${n}`);
		expect(await signInBehindProxy('203.0.113.8', '198.51.100.1')).toBe(401);
		expect(await signInBehindProxy('203.0.113.9')).toBe(401);
	});
});
