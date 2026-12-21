// Antrean membaca metadata; byte bukti hanya diambil saat admin meminta unduhan.
import { pool } from '../config/database.js';

export async function listPaymentReviews() {
    const [rows] = await pool.execute(
        `SELECT o.case_id AS caseId, c.title, u.name AS ownerName, u.email AS ownerEmail,
                o.package_code AS packageCode, o.amount_idr AS amountIdr,
                o.submitted_at AS submittedAt, o.proof_mime AS proofMime
         FROM dossier_orders o JOIN cases c ON c.id = o.case_id JOIN users u ON u.id = c.owner_id
         WHERE o.status = 'under_review'
         ORDER BY o.submitted_at, o.case_id`,
    );
    return rows;
}

export async function findPaymentProof(caseId, submittedAt) {
    const [[row]] = await pool.execute(
        `SELECT proof_file AS file, proof_mime AS mime FROM dossier_orders
         WHERE case_id = ? AND submitted_at = ? AND status = 'under_review'`,
        [caseId, submittedAt],
    );
    return row;
}

export async function reviewPayment(caseId, submittedAt, status, note) {
    // Keputusan hanya berlaku untuk unggahan yang sedang dilihat admin.
    const [result] = await pool.execute(
        `UPDATE dossier_orders
         SET status = ?, review_note = ?, reviewed_at = UTC_TIMESTAMP(3)
         WHERE case_id = ? AND submitted_at = ? AND status = 'under_review' AND proof_file IS NOT NULL`,
        [status, note, caseId, submittedAt],
    );
    return result.affectedRows > 0;
}

export async function listConsultationReviews() {
    const [rows] = await pool.execute(
        `SELECT r.case_id AS caseId, c.title, u.name AS ownerName, u.email AS ownerEmail,
                r.description, r.preferred_at_wib AS preferredAt, r.status, r.admin_note AS adminNote,
                cc.whatsapp
         FROM consultation_requests r JOIN cases c ON c.id = r.case_id JOIN users u ON u.id = c.owner_id
         LEFT JOIN consultation_contacts cc ON cc.case_id = r.case_id
         ORDER BY r.status IN ('submitted', 'in_progress') DESC, r.created_at DESC, r.case_id DESC`,
    );
    return rows;
}

// Cocokkan status lama agar keputusan dari dua tab tidak saling menimpa.
export async function reviewConsultation(caseId, previousStatus, status, note) {
    const [result] = await pool.execute(
        `UPDATE consultation_requests SET status = ?, admin_note = ? WHERE case_id = ? AND status = ?`,
        [status, note, caseId, previousStatus],
    );
    return result.affectedRows > 0;
}
