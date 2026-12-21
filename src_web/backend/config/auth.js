// Atur masa berlaku dan algoritma JWT di satu tempat.
import jwt from 'jsonwebtoken';

const secret = process.env.JWT_SECRET;
if (!secret || Buffer.byteLength(secret) < 32) {
    throw new Error('Isi JWT_SECRET dengan secret acak minimal 32 byte.');
}

export const tokenLifetime = 3600;

export function createAccessToken(userId) {
    return jwt.sign({}, secret, { algorithm: 'HS256', subject: String(userId), expiresIn: tokenLifetime });
}

// Batasi verifikasi ke algoritma HS256 yang juga dipakai saat menerbitkan token.
export function verifyAccessToken(token) {
    return jwt.verify(token, secret, { algorithms: ['HS256'] });
}
