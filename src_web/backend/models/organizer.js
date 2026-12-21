// Organizer menyusun kategori dan tag dari relasi yang dipakai kembali oleh dossier.
import { pool } from '../config/database.js';
import { categoryExists, listCaseEvidences } from './evidences.js';

// Susun daftar label yang sama untuk tampilan Organizer dan ekspor dossier.
export async function readOrganizer(caseId, database = pool) {
    const evidence = await listCaseEvidences(caseId, database);
    const [categories] = await database.query('SELECT id, name FROM categories ORDER BY name');
    const [tagLinks] = await database.execute(
        `SELECT link.evidence_id AS evidenceId, tag.name
         FROM evidence_tags link JOIN tags tag ON tag.case_id = link.case_id AND tag.id = link.tag_id
         WHERE link.case_id = ? ORDER BY tag.name`,
        [caseId],
    );

    const categoryById = new Map(categories.map((item) => [item.id, item.name]));
    const evidenceById = new Map(evidence.map((item) => [item.id, {
        ...item, category: categoryById.get(item.categoryId) ?? null, tags: [],
    }]));
    for (const link of tagLinks) evidenceById.get(link.evidenceId)?.tags.push(link.name);
    return { categories, evidences: [...evidenceById.values()] };
}

export async function updateEvidenceLabels(caseId, evidenceId, { categoryId, notes, tags }) {
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        const [[evidence]] = await connection.execute(
            'SELECT id FROM evidences WHERE case_id = ? AND id = ? FOR UPDATE', [caseId, evidenceId],
        );
        if (!evidence || (categoryId !== null && !await categoryExists(categoryId, connection))) {
            await connection.rollback();
            return evidence ? 'INVALID_CATEGORY' : 'EVIDENCE_NOT_FOUND';
        }

        // Ganti metadata dan relasi tag dalam satu transaksi. File dan hash tidak disentuh.
        await connection.execute(
            'UPDATE evidences SET category_id = ?, notes = ? WHERE case_id = ? AND id = ?',
            [categoryId, notes, caseId, evidenceId],
        );
        await connection.execute('DELETE FROM evidence_tags WHERE case_id = ? AND evidence_id = ?', [caseId, evidenceId]);
        for (const name of tags) {
            const [tag] = await connection.execute(
                'INSERT INTO tags (case_id, name) VALUES (?, ?) ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)',
                [caseId, name],
            );
            await connection.execute(
                `INSERT INTO evidence_tags (case_id, evidence_id, tag_id) VALUES (?, ?, ?)
                 ON DUPLICATE KEY UPDATE tag_id = tag_id`,
                [caseId, evidenceId, tag.insertId],
            );
        }
        await connection.commit();
        return null;
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}
