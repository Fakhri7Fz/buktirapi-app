// Jadwal di formulir adalah usulan WIB; pengguna dapat memeriksa hasil pemrosesan.
import { useState } from 'react';
import { submitConsultation } from '../services/api.js';
import { adminWhatsAppNumber, adminWhatsAppUrl, consultationWhatsAppUrl } from '../services/contact.js';

const statuses = {
    submitted: 'Menunggu diproses', in_progress: 'Sedang diproses',
    completed: 'Selesai diproses', rejected: 'Ditolak',
};

export default function Consultation({ caseId, token, onLogout, checkout }) {
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');
    const [savedLink, setSavedLink] = useState(null);
    const { order, consultation } = checkout.data ?? {};
    const available = order?.status === 'verified' && order.packageCode === 'assist';

    // Siapkan tab dari klik pengguna, tetapi arahkan ke WhatsApp hanya setelah pengajuan tersimpan.
    async function submit(event) {
        event.preventDefault();
        const fields = Object.fromEntries(new FormData(event.currentTarget));
        const whatsappTab = window.open('', '_blank');
        if (whatsappTab) whatsappTab.opener = null;
        setPending(true);
        setError('');
        try {
            const { data } = await submitConsultation(token, caseId, fields);
            const link = consultationWhatsAppUrl(caseId, data.consultation.whatsapp);
            setSavedLink(link);
            if (whatsappTab && !whatsappTab.closed) whatsappTab.location.replace(link);
            checkout.refresh();
        } catch (err) {
            whatsappTab?.close();
            if (err.status === 401) onLogout(true);
            else setError(err.message);
        } finally {
            setPending(false);
        }
    }

    return (
        <section id="connect-lawyer" className="panel case-tool" aria-labelledby="consultation-heading">
            <h2 id="consultation-heading">Connect Lawyer</h2>
            <p>WhatsApp admin: <a href={adminWhatsAppUrl} target="_blank" rel="noopener noreferrer">{adminWhatsAppNumber}</a></p>
            {savedLink && <p className="notice" role="status">Pengajuan tersimpan. <a href={savedLink} target="_blank" rel="noopener noreferrer">Buka pesan WhatsApp</a> jika tab tidak terbuka.</p>}
            {checkout.loading ? <p role="status">Memuat status konsultasi…</p> :
                checkout.error ? <p>Status konsultasi belum dapat dimuat. Coba lagi dari Summary.</p> :
                !available ? <p>Pengajuan konsultasi tersedia setelah pembayaran paket Assist terverifikasi. <a href="#summary">Buka Summary</a>.</p> :
                consultation ? <>
                    <p className="notice" role="status">{statuses[consultation.status]}</p>
                    <p>Jadwal yang diajukan: {consultation.preferredAt.slice(0, 16)} WIB.</p>
                    {consultation.whatsapp && <p>Nomor WhatsApp pemohon: {consultation.whatsapp}</p>}
                    {consultation.adminNote && <p>Catatan admin: {consultation.adminNote}</p>}
                    <div className="tool-actions">
                        <button type="button" className="secondary" onClick={checkout.refresh}>Cek status konsultasi</button>
                        {!savedLink && <a className="tool-link" href={consultationWhatsAppUrl(caseId, consultation.whatsapp)}
                            target="_blank" rel="noopener noreferrer">Buka pesan WhatsApp</a>}
                    </div>
                </> : (
                    <form className="checkout-form" onSubmit={submit}>
                        <p>Ajukan ringkasan dan jadwal untuk ditinjau. Jadwal belum dikonfirmasi sampai permohonan diproses.</p>
                        <p>Setelah tersimpan, WhatsApp akan membuka pesan untuk admin. Tekan Kirim di WhatsApp untuk meneruskannya.</p>
                        {error && <p className="error" role="alert">{error}</p>}
                        <label>Nomor WhatsApp Anda<input type="tel" name="whatsapp" autoComplete="tel" maxLength={24} required /></label>
                        <label>Ringkasan perkara<textarea name="description" rows={4} maxLength={2000} required /></label>
                        <label>Pilihan jadwal konsultasi (WIB)<input type="datetime-local" name="preferredAt" required /></label>
                        <button type="submit" className="tool-button" disabled={pending}>Simpan dan buka WhatsApp</button>
                    </form>
                )}
        </section>
    );
}
