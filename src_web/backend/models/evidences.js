// Metadata Vault dicari berdasarkan perkara serta ID bukti jika diperlukan.
import { pool } from '../config/database.js';
import { memberAccess } from './case-access.js';

function serialize(row) {
    return { ...row, uploadedAt: row.uploadedAt.replace(' ', 'T') + 'Z' };
}

export async function listCaseEvidences(caseId, database = pool) {
    const [rows] = await database.execute(
        `SELECT id, case_id AS caseId, original_name AS originalName, mime_type AS mimeType,
                size_bytes AS sizeBytes, sha256, uploaded_at AS uploadedAt,
                category_id AS categoryId, evidence_date AS evidenceDate, source, notes
         FROM evidences WHERE case_id = ? ORDER BY uploaded_at DESC, id DESC`,
        [caseId],
    );
    return rows.map(serialize);
}

export async function findEvidenceFile(caseId, evidenceId) {
    const [[file]] = await pool.execute(
        `SELECT storage_key AS storageKey, original_name AS originalName, mime_type AS mimeType
         FROM evidences WHERE case_id = ? AND id = ?`,
        [caseId, evidenceId],
    );
    return file;
}

export async function categoryExists(categoryId, database = pool) {
    const [[category]] = await database.execute('SELECT id FROM categories WHERE id = ?', [categoryId]);
    return Boolean(category);
}

// Periksa ulang akses perkara pada saat metadata unggahan ditulis.
export async function insertEvidence(record, userId, storageKey) {
    const [result] = await pool.execute(
        `INSERT INTO evidences (case_id, uploaded_by, category_id, original_name, storage_key, mime_type,
             size_bytes, sha256, evidence_date, source, notes, uploaded_at)
         SELECT c.id, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
         FROM cases c
         WHERE c.id = ? AND c.status = 'active' AND (c.owner_id = ? OR ${memberAccess})`,
        [userId, record.categoryId, record.originalName, storageKey, record.mimeType, record.sizeBytes,
            record.sha256, record.evidenceDate, record.source, record.notes, new Date(record.uploadedAt),
            record.caseId, userId, userId, userId],
    );
    return result.affectedRows ? { id: result.insertId, ...record } : null;
}
