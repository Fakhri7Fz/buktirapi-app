// Jadwal di formulir adalah usulan WIB; pengguna dapat memeriksa hasil pemrosesan.
import { useState } from 'react';
import { submitConsultation } from '../services/api.js';

const statuses = {
    submitted: 'Menunggu diproses', in_progress: 'Sedang diproses',
    completed: 'Selesai diproses', rejected: 'Ditolak',
};

export default function Consultation({ caseId, token, onLogout, checkout }) {
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');
    const { order, consultation } = checkout.data ?? {};
    const available = order?.status === 'verified' && order.packageCode === 'assist';

    // Muat ulang status setelah pengajuan dicatat oleh server.
    async function submit(event) {
        event.preventDefault();
        const fields = Object.fromEntries(new FormData(event.currentTarget));
        setPending(true);
        setError('');
        try {
            await submitConsultation(token, caseId, fields);
            checkout.refresh();
        } catch (err) {
            if (err.status === 401) onLogout(true);
            else setError(err.message);
        } finally {
            setPending(false);
        }
    }

    return (
        <section id="connect-lawyer" className="panel case-tool" aria-labelledby="consultation-heading">
            <h2 id="consultation-heading">Connect Lawyer</h2>
            {checkout.loading ? <p role="status">Memuat status konsultasi…</p> :
                checkout.error ? <p>Status konsultasi belum dapat dimuat. Coba lagi dari Summary.</p> :
                !available ? <p>Pengajuan konsultasi tersedia setelah pembayaran paket Assist terverifikasi. <a href="#summary">Buka Summary</a>.</p> :
                consultation ? <>
                    <p className="notice" role="status">{statuses[consultation.status]}</p>
                    <p>Jadwal yang diajukan: {consultation.preferredAt.slice(0, 16)} WIB.</p>
                    {consultation.adminNote && <p>Catatan admin: {consultation.adminNote}</p>}
                    <button type="button" className="secondary tool-button" onClick={checkout.refresh}>Cek status konsultasi</button>
                </> : (
                    <form className="checkout-form" onSubmit={submit}>
                        <p>Ajukan ringkasan dan jadwal untuk ditinjau. Jadwal belum dikonfirmasi sampai permohonan diproses.</p>
                        {error && <p className="error" role="alert">{error}</p>}
                        <label>Ringkasan perkara<textarea name="description" rows={4} maxLength={2000} required /></label>
                        <label>Pilihan jadwal konsultasi (WIB)<input type="datetime-local" name="preferredAt" required /></label>
                        <button type="submit" className="tool-button" disabled={pending}>Kirim pengajuan</button>
                    </form>
                )}
        </section>
    );
}
