// Admin yang sudah diotorisasi dapat meninjau berkas dan menyampaikan keputusan.
import { findPaymentProof, listConsultationReviews, listPaymentReviews, reviewConsultation, reviewPayment } from '../models/admin.js';
import { parseId, validDate } from './validation.js';

const invalid = { error: { code: 'INVALID_INPUT', message: 'Periksa status, identitas pengajuan, dan catatan (maks. 500 karakter).' } };
const stale = { error: { code: 'REVIEW_CHANGED', message: 'Pengajuan sudah berubah. Muat ulang daftar sebelum memprosesnya.' } };
const proofExtensions = { 'image/jpeg': '.jpg', 'image/png': '.png', 'application/pdf': '.pdf' };
const consultationTransitions = {
    submitted: ['in_progress', 'completed', 'rejected'],
    in_progress: ['completed', 'rejected'],
};

function validSubmissionTime(value) {
    return typeof value === 'string' && validDate(value.slice(0, 10))
        && /^ (?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{3})?$/.test(value.slice(10));
}

function validReviewNote(note, status) {
    if (note === undefined || note === null) return status !== 'rejected';
    return typeof note === 'string' && note.trim().length <= 500 && (status !== 'rejected' || Boolean(note.trim()));
}

export async function showPayments(_req, res) {
    return res.json({ data: await listPaymentReviews() });
}

// Unduh versi bukti yang tercantum di antrean, bukan unggahan pengganti yang belum ditinjau.
export async function downloadPaymentProof(req, res) {
    const caseId = parseId(req.params.caseId);
    const { submittedAt } = req.query;
    if (!caseId || !validSubmissionTime(submittedAt)) return res.status(400).json(invalid);

    const proof = await findPaymentProof(caseId, submittedAt);
    const extension = proof && proofExtensions[proof.mime];
    if (!proof?.file || !extension) return res.status(409).json(stale);

    res.attachment(`bukti-pembayaran-${caseId}${extension}`);
    res.set('X-Content-Type-Options', 'nosniff');
    return res.send(proof.file);
}

// Terima hanya keputusan akhir untuk bukti yang masih menunggu tinjauan.
export async function decidePayment(req, res) {
    const caseId = parseId(req.params.caseId);
    const { submittedAt, status, note } = req.body ?? {};
    if (!caseId || !validSubmissionTime(submittedAt) || !['verified', 'rejected'].includes(status) || !validReviewNote(note, status)) {
        return res.status(400).json(invalid);
    }
    if (!await reviewPayment(caseId, submittedAt, status, note?.trim() || null)) return res.status(409).json(stale);
    return res.json({ data: { status } });
}

export async function showConsultations(_req, res) {
    return res.json({ data: await listConsultationReviews() });
}

// Batasi perubahan status agar pengajuan yang selesai atau ditolak tidak dibuka kembali.
export async function decideConsultation(req, res) {
    const caseId = parseId(req.params.caseId);
    const { previousStatus, status, note } = req.body ?? {};
    if (!caseId || typeof previousStatus !== 'string' || !Object.hasOwn(consultationTransitions, previousStatus)
        || !consultationTransitions[previousStatus].includes(status) || !validReviewNote(note, status)) {
        return res.status(400).json(invalid);
    }
    if (!await reviewConsultation(caseId, previousStatus, status, note?.trim() || null)) return res.status(409).json(stale);
    return res.json({ data: { status } });
}
