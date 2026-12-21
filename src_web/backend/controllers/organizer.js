// Organizer menerima satu set kategori, catatan, dan tag untuk sebuah bukti.
import { readOrganizer, updateEvidenceLabels } from '../models/organizer.js';
import { parseId } from './validation.js';

export async function getOrganizer(req, res) {
    return res.json({ data: await readOrganizer(req.caseId) });
}

// Validasi paket kategori dan tag sebelum meneruskan penggantian label ke model.
export async function saveEvidenceLabels(req, res) {
    const evidenceId = parseId(req.params.evidenceId);
    const { categoryId, notes, tags } = req.body ?? {};
    if (!evidenceId || (categoryId !== null && !parseId(categoryId))
        || (notes !== null && (typeof notes !== 'string' || notes.length > 2000))
        || !Array.isArray(tags) || tags.length > 12
        || tags.some((tag) => typeof tag !== 'string' || !tag.trim() || tag.trim().length > 60 || /[,\x00-\x1f\x7f]/.test(tag))) {
        return res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'Periksa pilihan kategori, catatan, dan tag.' } });
    }

    const tagNames = [...new Set(tags.map((tag) => tag.trim()))].sort();
    const error = await updateEvidenceLabels(req.caseId, evidenceId, {
        categoryId: parseId(categoryId), notes: notes?.trim() || null, tags: tagNames,
    });
    if (error === 'EVIDENCE_NOT_FOUND') {
        return res.status(404).json({ error: { code: error, message: 'Bukti tidak ditemukan dalam perkara ini.' } });
    }
    if (error === 'INVALID_CATEGORY') {
        return res.status(400).json({ error: { code: error, message: 'Kategori tidak tersedia.' } });
    }
    return res.json({ data: await readOrganizer(req.caseId) });
}
