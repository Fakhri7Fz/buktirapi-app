// Controller memvalidasi masukan dan menerjemahkan hasil model ke respons REST.
import { insertActiveCase, listAccessibleCases } from '../models/cases.js';

export async function listCases(req, res) {
    return res.json({ data: await listAccessibleCases(req.userId) });
}

// Normalisasi input sebelum menyimpan perkara atas nama pengguna dari sesi.
export async function createCase(req, res) {
    const { title, description = null, lossAmountIdr = null } = req.body ?? {};
    const trimmedTitle = typeof title === 'string' ? title.trim() : '';
    if (!trimmedTitle || trimmedTitle.length > 160
        || (description !== null && (typeof description !== 'string' || description.length > 2000))
        || (lossAmountIdr !== null && (!Number.isInteger(lossAmountIdr) || lossAmountIdr < 0 || lossAmountIdr > 4294967295))) {
        return res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'Periksa judul, deskripsi, dan nominal kerugian.' } });
    }

    const result = await insertActiveCase(req.userId, {
        title: trimmedTitle,
        description: description?.trim() || null,
        lossAmountIdr,
    });
    if (result.error === 'UNAUTHORIZED') {
        return res.status(401).json({ error: { code: result.error, message: 'Silakan masuk kembali.' } });
    }
    return res.status(201).json({ data: result.data });
}
