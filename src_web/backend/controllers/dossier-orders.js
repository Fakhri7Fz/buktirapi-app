// Checkout menahan PDF dan konsultasi sampai bukti pembayaran terverifikasi.
import multer from 'multer';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { choosePackage, readCheckout, submitConsultation, submitProof } from '../models/dossier-orders.js';
import { normalizePhone, validDate } from './validation.js';

const prices = { basic: 49000, assist: 249000 };
const invalid = { error: { code: 'INVALID_INPUT', message: 'Periksa data yang dikirim.' } };
const paymentRequired = { error: { code: 'PAYMENT_REQUIRED', message: 'Pembayaran dossier belum terverifikasi.' } };
const assistRequired = { error: { code: 'ASSIST_REQUIRED', message: 'Layanan ini memerlukan paket Assist yang terverifikasi.' } };
const qrisPath = process.env.BUKTIRAPI_QRIS_PATH
    ? resolve(process.env.BUKTIRAPI_QRIS_PATH)
    : fileURLToPath(new URL('../payment-assets/qris.png', import.meta.url));
const qrisUnavailable = { error: { code: 'QRIS_UNAVAILABLE', message: 'Gambar QRIS belum tersedia.' } };
const receiveFile = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 2 * 1024 * 1024 + 1, fields: 1, fieldSize: 32, files: 1 },
}).single('proof');

// Anggota hanya membutuhkan status pembayaran, bukan detail pesanan atau konsultasi.
export async function showCheckout(req, res) {
    const data = await readCheckout(req.caseId);
    if (req.caseOwnerId !== req.userId) {
        return res.json({ data: { order: data.order ? { status: data.order.status } : null, consultation: null } });
    }
    return res.json({ data });
}

// Ambil harga dari daftar server agar nominal kiriman klien tidak menentukan tagihan.
export async function selectPackage(req, res) {
    const { packageCode } = req.body ?? {};
    if (typeof packageCode !== 'string' || !Object.hasOwn(prices, packageCode)) return res.status(400).json(invalid);
    return res.json({ data: await choosePackage(req.caseId, packageCode, prices[packageCode]) });
}

// Gambar tetap di luar direktori publik dan hanya dikirim kepada pemilik yang bisa mengirim bukti.
export async function showPaymentQris(req, res, next) {
    const { order } = await readCheckout(req.caseId);
    if (!['awaiting_proof', 'rejected'].includes(order?.status)) {
        return res.status(409).json({ error: { code: 'ORDER_CHANGED', message: 'Pesanan ini tidak sedang menunggu pembayaran.' } });
    }

    return res.sendFile(qrisPath, { cacheControl: false, headers: { 'X-Content-Type-Options': 'nosniff' } }, (error) => {
        if (!error) return;
        if (!res.headersSent && error.code === 'ENOENT') return res.status(404).json(qrisUnavailable);
        return next(error);
    });
}

// Batasi ukuran multipart sebelum memvalidasi isi file di controller.
export function receiveProof(req, res, next) {
    if (!req.is('multipart/form-data')) return res.status(400).json(invalid);
    return receiveFile(req, res, (error) => {
        if (!error && req.file?.size <= 2 * 1024 * 1024) return next();
        if (error?.code === 'LIMIT_FILE_SIZE' || req.file?.size > 2 * 1024 * 1024) {
            return res.status(413).json({ error: { code: 'FILE_TOO_LARGE', message: 'Bukti pembayaran maksimal 2 MiB.' } });
        }
        return res.status(400).json(invalid);
    });
}

export async function uploadProof(req, res) {
    const { packageCode } = req.body ?? {};
    const file = req.file.buffer;
    let mimeType;
    // Kenali format dari isi file, bukan MIME yang dikirim browser.
    if (file.subarray(0, 3).toString('hex') === 'ffd8ff') mimeType = 'image/jpeg';
    if (file.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') mimeType = 'image/png';
    if (/^%PDF-[12]\.\d/.test(file.subarray(0, 8).toString('latin1'))) mimeType = 'application/pdf';
    if (typeof packageCode !== 'string' || !Object.hasOwn(prices, packageCode)) return res.status(400).json(invalid);
    if (!mimeType) {
        return res.status(415).json({ error: { code: 'UNSUPPORTED_FILE_TYPE', message: 'Gunakan bukti berformat JPG, PNG, atau PDF.' } });
    }
    const data = await submitProof(req.caseId, packageCode, mimeType, file);
    if (!data) return res.status(409).json({ error: { code: 'ORDER_CHANGED', message: 'Pesanan sudah berubah. Muat ulang status pembayaran.' } });
    return res.json({ data });
}

// Lindungi unduhan PDF tanpa bergantung pada tampilan tombol di browser.
export async function requireVerifiedOrder(req, res, next) {
    const { order } = await readCheckout(req.caseId);
    return order?.status === 'verified' ? next() : res.status(402).json(paymentRequired);
}

// Batasi konsultasi dan berbagi dossier ke pesanan Assist yang terverifikasi.
export async function requireAssistOrder(req, res, next) {
    const { order } = await readCheckout(req.caseId);
    return order?.status === 'verified' && order.packageCode === 'assist'
        ? next() : res.status(403).json(assistRequired);
}

// Simpan usulan waktu sebagai waktu kalender WIB, tanpa konversi zona waktu.
export async function requestConsultation(req, res) {
    const { description, preferredAt, whatsapp } = req.body ?? {};
    const notes = typeof description === 'string' ? description.trim() : '';
    const phone = normalizePhone(whatsapp);
    if (!phone || !notes || notes.length > 2000 || typeof preferredAt !== 'string'
        || !validDate(preferredAt.slice(0, 10)) || !/^T(?:[01]\d|2[0-3]):[0-5]\d$/.test(preferredAt.slice(10))) {
        return res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'Isi nomor WhatsApp yang valid, ringkasan perkara, dan pilihan jadwal.' } });
    }
    const data = await submitConsultation(req.caseId, notes, preferredAt.replace('T', ' ') + ':00', phone);
    if (!data.consultation) return res.status(403).json(assistRequired);
    return res.json({ data });
}
