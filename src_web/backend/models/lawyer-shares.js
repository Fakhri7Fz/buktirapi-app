// Daftar pengelolaan hanya membaca metadata tautan. Token dan PDF punya jalur tersendiri.
import { pool } from '../config/database.js';

export async function listShares(caseId, ownerId) {
    const [shares] = await pool.execute(
        `SELECT s.id, s.recipient, s.expires_at AS expiresAt,
                CASE WHEN s.revoked_at IS NOT NULL THEN 'revoked'
                     WHEN s.expires_at <= UTC_TIMESTAMP(3) THEN 'expired' ELSE 'active' END AS status,
                r.amount_idr AS referralAmountIdr
         FROM lawyer_shares s LEFT JOIN lawyer_referrals r ON r.share_id = s.id
         WHERE s.case_id = ? AND s.owner_id = ? ORDER BY s.created_at DESC, s.id DESC`,
        [caseId, ownerId],
    );
    return shares.map((share) => ({ ...share, expiresAt: share.expiresAt.replace(' ', 'T') + 'Z' }));
}

export async function insertShare({ caseId, ownerId, recipient, tokenHash, pdf, expiresAt }) {
    const [share] = await pool.execute(
        `INSERT INTO lawyer_shares (case_id, owner_id, recipient, token_hash, pdf_snapshot, expires_at)
         SELECT id, owner_id, ?, ?, ?, ? FROM cases WHERE id = ? AND owner_id = ? AND status = 'active'`,
        [recipient, tokenHash, pdf, expiresAt, caseId, ownerId],
    );
    return share.affectedRows ? share.insertId : null;
}

export async function revokeShare(caseId, ownerId, shareId) {
    const [result] = await pool.execute(
        `UPDATE lawyer_shares SET revoked_at = COALESCE(revoked_at, UTC_TIMESTAMP(3)), pdf_snapshot = NULL
         WHERE case_id = ? AND owner_id = ? AND id = ?`, [caseId, ownerId, shareId],
    );
    return Boolean(result.affectedRows);
}

// Cek masa berlaku dan pembayaran Assist sebelum mengambil byte snapshot.
export async function readSharedPdf(tokenHash) {
    const [[share]] = await pool.execute(
        `SELECT s.pdf_snapshot AS pdf FROM lawyer_shares s
         JOIN cases c ON c.id = s.case_id AND c.owner_id = s.owner_id
         JOIN dossier_orders o ON o.case_id = c.id AND o.status = 'verified' AND o.package_code = 'assist'
         WHERE s.token_hash = ? AND s.expires_at > UTC_TIMESTAMP(3)
               AND s.revoked_at IS NULL AND c.status = 'active'`, [tokenHash],
    );
    return share?.pdf;
}

export async function recordReferral(caseId, ownerId, shareId, amountIdr) {
    const [[share]] = await pool.execute(
        `SELECT s.id, u.plan FROM lawyer_shares s JOIN users u ON u.id = s.owner_id
         WHERE s.case_id = ? AND s.owner_id = ? AND s.id = ?`,
        [caseId, ownerId, shareId],
    );
    if (!share) return 'SHARE_NOT_FOUND';
    if (share.plan === 'firm_team') return 'REFERRAL_FORBIDDEN';
    // Satu rujukan per tautan. Permintaan ulang memperbarui nominal yang sama.
    await pool.execute(
        `INSERT INTO lawyer_referrals (share_id, amount_idr) VALUES (?, ?)
         ON DUPLICATE KEY UPDATE amount_idr = ?, updated_at = UTC_TIMESTAMP(3)`,
        [shareId, amountIdr, amountIdr],
    );
    return null;
}
