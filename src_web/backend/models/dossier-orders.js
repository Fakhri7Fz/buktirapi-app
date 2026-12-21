// Nominal ditetapkan server. Status verifikasi tidak pernah diterima dari pengguna.
import { pool } from '../config/database.js';

// Pisahkan status pembayaran dan konsultasi tanpa membaca byte bukti pembayaran.
export async function readCheckout(caseId) {
    const [[row]] = await pool.execute(
        `SELECT o.package_code AS packageCode, o.amount_idr AS amountIdr, o.status,
                o.review_note AS reviewNote, r.status AS consultationStatus,
                r.preferred_at_wib AS preferredAt, r.admin_note AS adminNote, cc.whatsapp
         FROM dossier_orders o LEFT JOIN consultation_requests r ON r.case_id = o.case_id
         LEFT JOIN consultation_contacts cc ON cc.case_id = r.case_id
         WHERE o.case_id = ?`,
        [caseId],
    );
    if (!row) return { order: null, consultation: null };
    const { consultationStatus, preferredAt, adminNote, whatsapp, ...order } = row;
    return {
        order,
        consultation: consultationStatus ? { status: consultationStatus, preferredAt, adminNote, whatsapp } : null,
    };
}

export async function choosePackage(caseId, packageCode, amountIdr) {
    // Izinkan ganti paket sebelum bukti dikirim atau setelah bukti ditolak.
    await pool.execute(
        `INSERT INTO dossier_orders (case_id, package_code, amount_idr) VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE
            package_code = IF(status IN ('awaiting_proof', 'rejected'), ?, package_code),
            amount_idr = IF(status IN ('awaiting_proof', 'rejected'), ?, amount_idr)`,
        [caseId, packageCode, amountIdr, packageCode, amountIdr],
    );
    return readCheckout(caseId);
}

export async function submitProof(caseId, packageCode, mimeType, file) {
    // Cegah formulir dari tab lama menimpa paket yang sudah diganti atau bukti yang sedang ditinjau.
    const [result] = await pool.execute(
        `UPDATE dossier_orders SET proof_mime = ?, proof_file = ?, status = 'under_review',
             submitted_at = GREATEST(UTC_TIMESTAMP(3), COALESCE(TIMESTAMPADD(MICROSECOND, 1000, submitted_at), UTC_TIMESTAMP(3))),
             reviewed_at = NULL, review_note = NULL
         WHERE case_id = ? AND package_code = ? AND status IN ('awaiting_proof', 'rejected')`,
        [mimeType, file, caseId, packageCode],
    );
    return result.affectedRows ? readCheckout(caseId) : null;
}

export async function submitConsultation(caseId, description, preferredAt, whatsapp) {
    // Simpan pengajuan dan nomor dalam satu transaksi. Kiriman ulang tidak mengganti pengajuan.
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        await connection.execute(
            `INSERT INTO consultation_requests (case_id, description, preferred_at_wib)
             SELECT case_id, ?, ? FROM dossier_orders
             WHERE case_id = ? AND status = 'verified' AND package_code = 'assist'
             ON DUPLICATE KEY UPDATE description = consultation_requests.description`,
            [description, preferredAt, caseId],
        );
        await connection.execute(
            `INSERT INTO consultation_contacts (case_id, whatsapp)
             SELECT r.case_id, ? FROM consultation_requests r JOIN dossier_orders o ON o.case_id = r.case_id
             WHERE r.case_id = ? AND o.status = 'verified' AND o.package_code = 'assist'
             ON DUPLICATE KEY UPDATE whatsapp = consultation_contacts.whatsapp`,
            [whatsapp, caseId],
        );
        await connection.commit();
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
    return readCheckout(caseId);
}
