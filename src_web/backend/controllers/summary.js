// Bentuk dossier di server dari metadata dan kronologi perkara.
import { pipeline } from 'node:stream/promises';
import { PDFDocument } from 'pdfkit';
import { readDossier } from '../models/summary.js';

const navy = '#1e3a8a';
const rupiah = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });
const calendar = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'UTC' });
const jakarta = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Jakarta' });
const formatDate = (value) => calendar.format(new Date(value + 'T00:00:00Z'));
const formatTimestamp = (value) => jakarta.format(new Date(value)) + ' WIB';

// Gunakan data perkara, bukti, dan kronologi yang sudah dibaca bersama.
export function buildPdf({ item, evidences, events }) {
    const doc = new PDFDocument({
        size: 'A4',
        margins: { top: 65, left: 50, right: 50, bottom: 54 },
        info: { Title: `Dossier BuktiRapi - Perkara ${item.id}`, Author: 'BuktiRapi' },
    });
    const text = (value) => doc.font('Helvetica').fontSize(10).fillColor('#152342').text(value, { lineGap: 3 });
    const heading = (value) => doc.moveDown().font('Helvetica-Bold').fontSize(14).fillColor(navy).text(value);
    const entry = (value) => doc.moveDown(0.6).font('Helvetica-Bold').fontSize(11).fillColor('#152342').text(value);

    doc.font('Helvetica-Bold').fontSize(24).fillColor(navy).text('Dossier Perkara');
    entry(item.title);
    text(`Nomor perkara: ${item.id}  |  Status: Aktif`);
    text(`Perkara dibuat: ${formatTimestamp(item.createdAt.replace(' ', 'T') + 'Z')}`);
    text(`Perkiraan kerugian: ${item.lossAmountIdr === null ? 'Belum diisi' : rupiah.format(item.lossAmountIdr)}`);
    if (item.description) text(item.description);

    heading('Daftar bukti dan integritas');
    if (!evidences.length) text('Belum ada bukti pada perkara ini.');
    for (const evidence of evidences) {
        entry(`Bukti #${evidence.id}  ${evidence.originalName}`);
        text(`Jenis dan ukuran: ${evidence.mimeType}, ${evidence.sizeBytes.toLocaleString('id-ID')} byte`);
        text(`Waktu unggah: ${formatTimestamp(evidence.uploadedAt)}`);
        if (evidence.evidenceDate) text(`Tanggal bukti: ${formatDate(evidence.evidenceDate)}`);
        if (evidence.source) text(`Sumber: ${evidence.source}`);
        text(`Kategori: ${evidence.category ?? 'Tanpa kategori'}  |  Tag: ${evidence.tags.join(', ') || 'Tanpa tag'}`);
        doc.font('Courier').fontSize(9).text(`SHA-256: ${evidence.sha256}`, { lineGap: 3 });
        if (evidence.notes) text(`Catatan: ${evidence.notes}`);
    }

    heading('Kronologi kejadian');
    if (!events.length) text('Belum ada kejadian pada perkara ini.');
    for (const event of events) {
        const time = event.eventTime ? ` - ${event.eventTime.slice(0, 5)} WIB` : '';
        entry(`${formatDate(event.eventDate)}${time} | ${event.title}`);
        if (event.description) text(event.description);
        if (event.evidences.length) {
            text(`Bukti pendukung: ${event.evidences.map((evidence) => `#${evidence.id} ${evidence.originalName}`).join(', ')}`);
        }
    }

    doc.end();
    return doc;
}

// Alirkan PDF ke respons agar tidak perlu menampung seluruh dokumen di memori.
export async function downloadDossier(req, res) {
    const dossier = await readDossier(req.caseId, req.userId);
    if (!dossier) {
        return res.status(404).json({ error: { code: 'CASE_NOT_FOUND', message: 'Perkara tidak ditemukan.' } });
    }
    const document = buildPdf(dossier);
    res.attachment(`dossier-perkara-${req.caseId}.pdf`);
    res.set('X-Content-Type-Options', 'nosniff');
    await pipeline(document, res);
}
