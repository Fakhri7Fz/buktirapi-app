// Batas ID dan tanggal mengikuti kolom INT UNSIGNED serta DATE di database.
export function parseId(value) {
    if ((typeof value !== 'string' && typeof value !== 'number') || !/^[0-9]+$/.test(String(value))) return null;
    const id = Number(value);
    return Number.isInteger(id) && id > 0 && id <= 4294967295 ? id : null;
}

// Bandingkan ulang hasil parsing untuk menolak tanggal yang dinormalisasi JavaScript.
export function validDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '1000-01-01') return false;
    const date = new Date(value + 'T00:00:00Z');
    return !Number.isNaN(date.valueOf()) && date.toISOString().startsWith(value);
}
// Gunakan aturan yang sama untuk nomor kontak pendaftaran dan pengajuan.
export function normalizePhone(value) {
    const phone = typeof value === 'string' ? value.trim().replace(/[ ()-]/g, '') : '';
    return /^\+?\d{8,15}$/.test(phone) ? phone : null;
}
