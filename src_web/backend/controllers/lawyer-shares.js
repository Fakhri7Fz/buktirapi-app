// Token hanya ditampilkan saat tautan dibuat dan disimpan di database sebagai SHA-256.
import { createHash, randomBytes } from 'node:crypto';
import { buffer } from 'node:stream/consumers';
import * as shares from '../models/lawyer-shares.js';
import { readDossier } from '../models/summary.js';
import { buildPdf } from './summary.js';
import { parseId } from './validation.js';

const shareMissing = { error: { code: 'SHARE_NOT_FOUND', message: 'Tautan tidak berlaku atau sudah berakhir.' } };
const invalid = { error: { code: 'INVALID_INPUT', message: 'Periksa nama advokat/LBH, masa akses, atau nominal komisi.' } };
const tokenHash = (token) => createHash('sha256').update(token).digest();
const allowedHours = [1, 24, 72, 168];

// Operasi berbagi dan pembayaran tidak didelegasikan kepada anggota perkara.
export function requireCaseOwner(req, res, next) {
    if (req.caseOwnerId !== req.userId) {
        return res.status(403).json({ error: { code: 'OWNER_REQUIRED', message: 'Hanya pemilik perkara yang dapat mengelola tautan.' } });
    }
    return next();
}

export async function listLawyerShares(req, res) {
    return res.json({ data: await shares.listShares(req.caseId, req.userId) });
}

// Buat salinan dossier sekali agar isi tautan tidak berubah mengikuti perkara.
export async function createLawyerShare(req, res) {
    const { recipient, expiresInHours } = req.body ?? {};
    const name = typeof recipient === 'string' ? recipient.trim() : '';
    if (!name || name.length > 120 || !allowedHours.includes(expiresInHours)) return res.status(400).json(invalid);
    const dossier = await readDossier(req.caseId, req.userId);
    if (!dossier) return res.status(404).json(shareMissing);

    // Tautan mengacu pada snapshot agar perubahan perkara berikutnya tidak ikut terbagi.
    const pdf = await buffer(buildPdf(dossier));
    if (pdf.length > 8 * 1024 * 1024) {
        return res.status(413).json({ error: { code: 'DOSSIER_TOO_LARGE', message: 'Dossier untuk tautan maksimal 8 MiB.' } });
    }
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + expiresInHours * 60 * 60 * 1000);
    const id = await shares.insertShare({
        caseId: req.caseId, ownerId: req.userId, recipient: name, tokenHash: tokenHash(token), pdf, expiresAt,
    });
    if (!id) return res.status(404).json(shareMissing);
    return res.status(201).json({ data: { id, token, expiresAt: expiresAt.toISOString() } });
}

export async function revokeLawyerShare(req, res) {
    const shareId = parseId(req.params.shareId);
    if (!shareId) return res.status(400).json(invalid);
    if (!await shares.revokeShare(req.caseId, req.userId, shareId)) return res.status(404).json(shareMissing);
    return res.json({ data: { id: shareId } });
}

// Catat nominal rujukan tanpa memproses pembayaran.
export async function saveReferral(req, res) {
    const shareId = parseId(req.params.shareId);
    const { amountIdr } = req.body ?? {};
    if (!shareId || !Number.isInteger(amountIdr) || amountIdr < 0 || amountIdr > 4294967295) {
        return res.status(400).json(invalid);
    }
    const error = await shares.recordReferral(req.caseId, req.userId, shareId, amountIdr);
    if (error === 'SHARE_NOT_FOUND') return res.status(404).json(shareMissing);
    if (error === 'REFERRAL_FORBIDDEN') {
        return res.status(403).json({ error: { code: error, message: 'Pencatatan komisi tersedia untuk akun Personal.' } });
    }
    return res.json({ data: { shareId, amountIdr } });
}

// Kirim snapshot hanya saat token cocok dan tautan masih berlaku.
export async function openSharedDossier(req, res) {
    const authorization = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.get('authorization') ?? '');
    if (!authorization) return res.status(404).json(shareMissing);
    // Token ini hanya diterima pada endpoint baca PDF ini, terpisah dari JWT pengguna.
    const pdf = await shares.readSharedPdf(tokenHash(authorization[1]));
    if (!pdf) return res.status(404).json(shareMissing);
    res.set('X-Content-Type-Options', 'nosniff');
    return res.type('application/pdf').send(pdf);
}
