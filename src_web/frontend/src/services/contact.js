// Gunakan satu nomor admin di footer dan di alur pengajuan konsultasi.
export const adminWhatsAppNumber = '0899-8628-968';
export const adminWhatsAppUrl = 'https://wa.me/628998628968';

export function consultationWhatsAppUrl(caseId, phone) {
    const contact = phone ? ` Nomor WhatsApp saya: ${phone}.` : '';
    const message = `Halo Admin BuktiRapi, saya sudah mengirim pengajuan konsultasi With Lawyer untuk perkara #${caseId}.${contact} Mohon bantuan untuk memeriksa pengajuan saya. Terima kasih.`;
    return `${adminWhatsAppUrl}?text=${encodeURIComponent(message)}`;
}
