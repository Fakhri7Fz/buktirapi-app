// Jalankan dari terminal tepercaya. Kata sandi acak hanya dicetak setelah akun berhasil dibuat.
import { randomBytes } from 'node:crypto';
import { pool } from '../config/database.js';
import { hashPassword } from '../config/password.js';
import { insertAdmin } from '../models/users.js';

const email = process.argv[2]?.trim().toLowerCase();
const name = process.argv[3]?.trim() ?? 'Admin BuktiRapi';

try {
    if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !name || name.length > 120) {
        throw new Error('Gunakan: npm.cmd run create-admin -- email@example.test "Nama Admin"');
    }
    const password = randomBytes(24).toString('base64url');
    await insertAdmin(name, email, await hashPassword(password));
    console.log(`Email admin: ${email}\nKata sandi admin: ${password}`);
} catch (error) {
    console.error(error.code === 'ER_DUP_ENTRY' ? 'Email sudah dipakai. Gunakan email khusus admin yang belum terdaftar.' : error.code || error.message);
    process.exitCode = 1;
} finally {
    await pool.end();
}
