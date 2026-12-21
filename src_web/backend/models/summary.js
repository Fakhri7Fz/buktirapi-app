// Baca semua bagian dossier dari snapshot yang sama.
import { pool } from '../config/database.js';
import { readOrganizer } from './organizer.js';
import { listTimeline } from './timelines.js';
import { memberAccess } from './case-access.js';

// Pakai transaksi baca agar metadata dan kronologi berasal dari snapshot yang konsisten.
export async function readDossier(caseId, userId) {
    const connection = await pool.getConnection();
    try {
        await connection.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
        await connection.query('START TRANSACTION READ ONLY');
        const [[item]] = await connection.execute(
            `SELECT c.id, c.title, c.description, c.loss_amount_idr AS lossAmountIdr,
                    c.created_at AS createdAt, c.status
             FROM cases c JOIN users actor ON actor.id = ?
             WHERE c.id = ? AND c.status = 'active' AND (c.owner_id = actor.id OR ${memberAccess})`,
            [userId, caseId, userId, userId],
        );
        if (!item) {
            await connection.rollback();
            return null;
        }
        const { evidences } = await readOrganizer(caseId, connection);
        const events = await listTimeline(caseId, connection);
        await connection.commit();
        return { item, evidences, events };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}
