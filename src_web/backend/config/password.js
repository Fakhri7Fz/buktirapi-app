// Pendaftaran dan pembuatan akun admin memakai format hash yang sama dengan login.
import { randomBytes, scrypt } from 'node:crypto';
import { promisify } from 'node:util';

export const deriveKey = promisify(scrypt);

export async function hashPassword(password) {
    const salt = randomBytes(16).toString('hex');
    const digest = await deriveKey(password, salt, 64);
    return `scrypt:${salt}:${digest.toString('hex')}`;
}
