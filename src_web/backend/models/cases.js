// Seluruh query perkara memakai ID pengguna dari sesi yang sudah diverifikasi.
import { pool } from '../config/database.js';
import { memberAccess } from './case-access.js';

// Bedakan pemilik dan anggota agar frontend dapat menampilkan aksi yang sesuai.
export async function listAccessibleCases(userId) {
    const [cases] = await pool.execute(
        `SELECT c.id, c.title, c.status, c.loss_amount_idr AS lossAmountIdr,
                IF(c.owner_id = ?, 'owner', 'member') AS accessRole
         FROM cases c
         WHERE c.owner_id = ? OR ${memberAccess}
         ORDER BY c.created_at DESC, c.id DESC`,
        [userId, userId, userId, userId],
    );
    return cases;
}

// Ambil status perkara sekaligus untuk pemeriksaan rute aktif.
export async function findAccessibleCase(caseId, userId) {
    const [[item]] = await pool.execute(
        `SELECT c.id, c.status, c.owner_id AS ownerId FROM cases c
         WHERE c.id = ? AND (c.owner_id = ? OR ${memberAccess})`,
        [caseId, userId, userId, userId],
    );
    return item;
}

export async function insertActiveCase(userId, { title, description, lossAmountIdr }) {
    try {
        // Pengguna dapat menyusun beberapa perkara; biaya berlaku saat ekspor.
        const [result] = await pool.execute(
            'INSERT INTO cases (owner_id, title, description, loss_amount_idr) VALUES (?, ?, ?, ?)',
            [userId, title, description, lossAmountIdr],
        );
        return { data: { id: result.insertId, title, status: 'active', lossAmountIdr, accessRole: 'owner' } };
    } catch (error) {
        if (error.code === 'ER_NO_REFERENCED_ROW_2') return { error: 'UNAUTHORIZED' };
        throw error;
    }
}
