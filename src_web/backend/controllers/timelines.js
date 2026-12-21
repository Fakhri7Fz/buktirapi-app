// Tanggal dan jam kejadian diterima sebagai nilai kalender lokal.
import { insertTimelineEvent, listTimeline } from '../models/timelines.js';
import { parseId, validDate } from './validation.js';

export async function getTimeline(req, res) {
    return res.json({ data: await listTimeline(req.caseId) });
}

// Validasi tanggal, jam, dan ID bukti sebelum menyimpan kejadian.
export async function createTimelineEvent(req, res) {
    const { title, description = null, eventDate, eventTime = null, evidenceIds = [] } = req.body ?? {};
    const trimmedTitle = typeof title === 'string' ? title.trim() : '';
    if (!trimmedTitle || trimmedTitle.length > 160 || !validDate(eventDate)
        || (eventTime !== null && (typeof eventTime !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(eventTime)))
        || (description !== null && (typeof description !== 'string' || description.length > 2000))
        || !Array.isArray(evidenceIds) || evidenceIds.length > 50 || evidenceIds.some((id) => !parseId(id))) {
        return res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'Periksa judul, tanggal, jam, dan bukti pendukung.' } });
    }

    const id = await insertTimelineEvent(req.caseId, {
        title: trimmedTitle, description: description?.trim() || null, eventDate, eventTime,
        evidenceIds: [...new Set(evidenceIds.map(parseId))],
    });
    if (!id) {
        return res.status(400).json({ error: { code: 'INVALID_EVIDENCE', message: 'Bukti pendukung harus berasal dari perkara ini.' } });
    }
    return res.status(201).json({ data: { id } });
}
