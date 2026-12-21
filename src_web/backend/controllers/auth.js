// Login mencocokkan hash scrypt sesuai format pada seed dan menerbitkan JWT.
import { timingSafeEqual } from 'node:crypto';
import { createAccessToken, tokenLifetime, verifyAccessToken } from '../config/auth.js';
import { deriveKey, hashPassword } from '../config/password.js';
import { findUserByEmail, insertUser, isAdminAccount } from '../models/users.js';

const invalidCredentials = { error: { code: 'INVALID_CREDENTIALS', message: 'Email atau kata sandi salah.' } };
const unauthorized = { error: { code: 'UNAUTHORIZED', message: 'Silakan masuk kembali.' } };

function normalizeEmail(email) {
    return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

function validEmail(email) {
    return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// Kirim identitas dan hak tampilan; akses admin tetap diperiksa ulang di server.
function session(user) {
    return {
        accessToken: createAccessToken(user.id),
        expiresIn: tokenLifetime,
        user: { id: user.id, name: user.name, email: user.email, isAdmin: Boolean(user.isAdmin) },
    };
}

// Validasi persetujuan sebelum membuat akun dan profil pendaftaran.
export async function register(req, res) {
    const { name, email, phone, password, privacyAccepted } = req.body ?? {};
    const normalizedEmail = normalizeEmail(email);
    const trimmedName = typeof name === 'string' ? name.trim() : '';
    const normalizedPhone = typeof phone === 'string' ? phone.trim().replace(/[ ()-]/g, '') : '';
    if (!trimmedName || trimmedName.length > 120 || !validEmail(normalizedEmail)
        || !/^\+?\d{8,15}$/.test(normalizedPhone) || privacyAccepted !== true
        || typeof password !== 'string' || password.length < 12 || password.length > 1024) {
        return res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'Isi nama, email, nomor HP, kata sandi minimal 12 karakter, dan setujui kebijakan privasi.' } });
    }

    // Pembelian dossier dilakukan terpisah dari pendaftaran akun.
    try {
        const user = await insertUser(trimmedName, normalizedEmail, await hashPassword(password), normalizedPhone);
        return res.status(201).json(session(user));
    } catch (error) {
        if (error.code !== 'ER_DUP_ENTRY') throw error;
        return res.status(409).json({ error: { code: 'EMAIL_ALREADY_REGISTERED', message: 'Email sudah terdaftar. Silakan masuk.' } });
    }
}

// Cocokkan kata sandi lalu terbitkan sesi dengan format yang sama seperti pendaftaran.
export async function login(req, res) {
    const { email, password } = req.body ?? {};
    const normalizedEmail = normalizeEmail(email);
    if (!validEmail(normalizedEmail)
        || typeof password !== 'string' || password.length === 0 || password.length > 1024) {
        return res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'Masukkan email dan kata sandi yang valid.' } });
    }

    const user = await findUserByEmail(normalizedEmail);
    const hash = /^scrypt:([a-f0-9]{32}):([a-f0-9]{128})$/.exec(user?.passwordHash ?? '');

    // Tetap jalankan scrypt ketika email tidak dikenal agar biaya verifikasi serupa.
    const digest = await deriveKey(password, hash?.[1] ?? '0'.repeat(32), 64);
    const expected = hash ? Buffer.from(hash[2], 'hex') : Buffer.alloc(64);
    if (!timingSafeEqual(digest, expected) || !hash) {
        return res.status(401).json(invalidCredentials);
    }

    return res.json(session(user));
}

// Ambil ID dari token terverifikasi, bukan dari body atau parameter permintaan.
export function requireAuth(req, res, next) {
    const match = /^Bearer (\S+)$/i.exec(req.get('authorization') ?? '');
    if (!match) return res.status(401).json(unauthorized);

    try {
        const claims = verifyAccessToken(match[1]);
        const userId = Number(claims.sub);
        if (typeof claims.sub !== 'string' || !Number.isInteger(userId) || userId < 1 || userId > 4294967295) {
            return res.status(401).json(unauthorized);
        }
        req.userId = userId;
    } catch {
        return res.status(401).json(unauthorized);
    }
    return next();
}

export async function requireAdmin(req, res, next) {
    // Periksa hak terbaru di database untuk setiap permintaan khusus admin.
    if (!await isAdminAccount(req.userId)) {
        return res.status(403).json({ error: { code: 'ADMIN_REQUIRED', message: 'Akses ini hanya untuk admin.' } });
    }
    return next();
}
