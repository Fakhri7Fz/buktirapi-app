// Validasi isi dan hash memakai byte asli dari berkas yang diterima.
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { open, rm } from 'node:fs/promises';
import { extname } from 'node:path';
import { maxFileSize, uploadsDirectory } from '../config/uploads.js';
import { findAccessibleCase } from '../models/cases.js';
import { categoryExists, findEvidenceFile, insertEvidence, listCaseEvidences } from '../models/evidences.js';
import { parseId, validDate } from './validation.js';

const invalidInput = { error: { code: 'INVALID_INPUT', message: 'Periksa berkas dan metadata yang diunggah.' } };
const unsupported = { error: { code: 'UNSUPPORTED_FILE_TYPE', message: 'Isi berkas harus cocok dengan format JPG, PNG, PDF, MP4, atau TXT UTF-8.' } };
const evidenceMissing = { error: { code: 'EVIDENCE_NOT_FOUND', message: 'Berkas bukti tidak ditemukan.' } };
const allowedMimeTypes = {
    '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
    '.pdf': 'application/pdf', '.mp4': 'video/mp4', '.txt': 'text/plain',
};

function rejectCase(res, item) {
    return item
        ? res.status(409).json({ error: { code: 'CASE_ARCHIVED', message: 'Perkara sudah diarsipkan.' } })
        : res.status(404).json({ error: { code: 'CASE_NOT_FOUND', message: 'Perkara tidak ditemukan.' } });
}

// Bedakan perkara arsip dari perkara yang tidak dapat diakses.
export async function requireActiveCase(req, res, next) {
    const caseId = parseId(req.params.caseId);
    if (!caseId) return res.status(400).json(invalidInput);
    const item = await findAccessibleCase(caseId, req.userId);
    if (item?.status !== 'active') return rejectCase(res, item);
    req.caseId = caseId;
    req.caseOwnerId = item.ownerId;
    return next();
}

export async function listEvidences(req, res) {
    return res.json({ data: await listCaseEvidences(req.caseId) });
}

// Periksa penanda format biner tanpa membaca seluruh berkas ke memori.
async function matchesFileHeader(path, mimeType) {
    const file = await open(path, 'r');
    const probe = Buffer.alloc(32);
    try {
        const { bytesRead } = await file.read(probe);
        const header = probe.subarray(0, bytesRead);
        switch (mimeType) {
            case 'image/jpeg':
                return header.subarray(0, 3).toString('hex') === 'ffd8ff';
            case 'image/png':
                return header.subarray(0, 8).toString('hex') === '89504e470d0a1a0a';
            case 'application/pdf':
                return /^%PDF-[12]\.\d/.test(header.toString('latin1'));
            case 'video/mp4':
                return bytesRead >= 16 && header.readUInt32BE(0) >= 16 && header.toString('ascii', 4, 8) === 'ftyp'
                    && /^(isom|iso[2-9]|mp4[12]|avc1|dash|M4V |MSNV)$/.test(header.toString('ascii', 8, 12));
            default:
                return false;
        }
    } finally {
        await file.close();
    }
}

function decodeText(decoder, bytes, stream) {
    try {
        return !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(decoder.decode(bytes, { stream }));
    } catch {
        return false;
    }
}

// Hitung SHA-256 secara streaming; untuk TXT, periksa UTF-8 pada aliran yang sama.
async function hashEvidence(path, mimeType) {
    if (mimeType !== 'text/plain' && !await matchesFileHeader(path, mimeType)) return null;
    const decoder = mimeType === 'text/plain' ? new TextDecoder('utf-8', { fatal: true }) : null;
    const hash = createHash('sha256');
    for await (const chunk of createReadStream(path)) {
        if (decoder && !decodeText(decoder, chunk, true)) return null;
        hash.update(chunk);
    }
    if (decoder && !decodeText(decoder, undefined, false)) return null;
    return hash.digest('hex');
}

function originalFilename(name) {
    // Browser umumnya mengirim nama UTF-8 di parameter multipart filename.
    const basename = name.split(/[\\/]/).pop();
    if (!/^[\x00-\xff]+$/.test(basename)) return basename;
    try {
        return new TextDecoder('utf-8', { fatal: true }).decode(Buffer.from(basename, 'latin1'));
    } catch {
        return basename;
    }
}

// Simpan metadata hanya setelah ukuran dan isi berkas lolos pemeriksaan.
export async function uploadEvidence(req, res) {
    const file = req.file;
    if (!file) return res.status(400).json(invalidInput);
    let saved = false;
    try {
        const fields = req.body ?? {};
        const { evidenceDate = null, source = null, notes = null } = fields;
        const categoryId = parseId(fields.categoryId);
        const originalName = originalFilename(file.originalname);
        if (!file.size || !originalName || originalName.length > 255 || /[\x00-\x1f\x7f]/.test(originalName)
            || Object.entries(fields).some(([key, value]) => !['categoryId', 'evidenceDate', 'source', 'notes'].includes(key) || typeof value !== 'string')
            || (fields.categoryId !== undefined && (!categoryId || !await categoryExists(categoryId)))
            || (evidenceDate !== null && !validDate(evidenceDate)) || source?.length > 160 || notes?.length > 2000) {
            return res.status(400).json(invalidInput);
        }
        if (file.size > maxFileSize) {
            return res.status(413).json({ error: { code: 'FILE_TOO_LARGE', message: 'Ukuran berkas maksimal 25 MiB.' } });
        }

        const extension = extname(originalName).toLowerCase();
        const mimeType = Object.hasOwn(allowedMimeTypes, extension) ? allowedMimeTypes[extension] : null;
        const sha256 = mimeType && await hashEvidence(file.path, mimeType);
        if (!sha256) return res.status(415).json(unsupported);

        // Query mengecek akses sekali lagi karena unggahan bisa memakan waktu.
        const record = await insertEvidence({
            caseId: req.caseId, originalName, mimeType, sizeBytes: file.size, sha256,
            uploadedAt: new Date().toISOString(), categoryId, evidenceDate,
            source: source?.trim() || null, notes: notes?.trim() || null,
        }, req.userId, file.filename);
        if (!record) return rejectCase(res, await findAccessibleCase(req.caseId, req.userId));
        saved = true;
        return res.status(201).json({ data: record });
    } finally {
        // Jika validasi atau penyimpanan metadata gagal, singkirkan berkas yang belum tercatat.
        if (!saved) await rm(file.path, { force: true }).catch((error) => console.error('Pembersihan unggahan gagal:', error.code));
    }
}

export async function downloadEvidence(req, res, next) {
    const evidenceId = parseId(req.params.evidenceId);
    if (!evidenceId) return res.status(400).json(invalidInput);
    const file = await findEvidenceFile(req.caseId, evidenceId);
    if (!file) return res.status(404).json(evidenceMissing);

    // Hanya storage key dari database yang dipakai. Root membatasi lokasi berkas.
    res.download(file.storageKey, file.originalName, {
        root: uploadsDirectory,
        cacheControl: false,
        headers: { 'Content-Type': file.mimeType, 'X-Content-Type-Options': 'nosniff' },
    }, (error) => {
        if (!error) return;
        if (!res.headersSent && error.status === 404) return res.status(404).json(evidenceMissing);
        return next(error);
    });
}
