// Urutkan kejadian berdasarkan waktu yang dicatat pengguna. Jam yang kosong tampil terakhir pada tanggal yang sama.
import { pool } from '../config/database.js';

export async function listTimeline(caseId, database = pool) {
    const [events] = await database.execute(
        `SELECT id, title, description, event_date AS eventDate, event_time AS eventTime
         FROM timelines WHERE case_id = ?
         ORDER BY event_date, event_time IS NULL, event_time, id`,
        [caseId],
    );
    const [links] = await database.execute(
        `SELECT link.timeline_id AS timelineId, evidence.id, evidence.original_name AS originalName
         FROM timeline_evidences link
         JOIN evidences evidence ON evidence.case_id = link.case_id AND evidence.id = link.evidence_id
         WHERE link.case_id = ? ORDER BY evidence.id`,
        [caseId],
    );
    const byId = new Map(events.map((event) => [event.id, { ...event, evidences: [] }]));
    for (const { timelineId, ...evidence } of links) byId.get(timelineId)?.evidences.push(evidence);
    return [...byId.values()];
}

// Simpan kejadian dan kaitan bukti secara atomik setelah memastikan bukti satu perkara.
export async function insertTimelineEvent(caseId, { title, description, eventDate, eventTime, evidenceIds }) {
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        if (evidenceIds.length) {
            const placeholders = evidenceIds.map(() => '?').join(', ');
            const [evidences] = await connection.execute(
                `SELECT id FROM evidences WHERE case_id = ? AND id IN (${placeholders})`,
                [caseId, ...evidenceIds],
            );
            if (evidences.length !== evidenceIds.length) {
                await connection.rollback();
                return null;
            }
        }

        // Simpan kejadian dan seluruh tautannya sebagai satu perubahan.
        const [event] = await connection.execute(
            'INSERT INTO timelines (case_id, title, description, event_date, event_time) VALUES (?, ?, ?, ?, ?)',
            [caseId, title, description, eventDate, eventTime],
        );
        if (evidenceIds.length) {
            await connection.execute(
                `INSERT INTO timeline_evidences (case_id, timeline_id, evidence_id)
                 VALUES ${evidenceIds.map(() => '(?, ?, ?)').join(', ')}`,
                evidenceIds.flatMap((id) => [caseId, event.insertId, id]),
            );
        }
        await connection.commit();
        return event.insertId;
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}
