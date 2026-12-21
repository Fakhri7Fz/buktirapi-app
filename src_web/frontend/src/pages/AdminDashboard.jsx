// Tampilkan antrean pembayaran dan konsultasi, tanpa membuka seluruh berkas perkara.
import { useEffect, useState } from 'react';
import { decideAdminConsultation, decideAdminPayment, downloadAdminProof, listAdminConsultations, listAdminPayments } from '../services/api.js';
import { saveDownload } from '../services/download.js';

const rupiah = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });
const jakarta = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' });
const extensions = { 'image/jpeg': '.jpg', 'image/png': '.png', 'application/pdf': '.pdf' };
const paymentActions = { verified: 'Setujui pembayaran', rejected: 'Tolak pembayaran' };
const consultationActions = { in_progress: 'Mulai proses', completed: 'Tandai selesai', rejected: 'Tolak pengajuan' };
const consultationStatuses = {
    submitted: 'Menunggu diproses', in_progress: 'Sedang diproses', completed: 'Selesai diproses', rejected: 'Ditolak',
};

// Setiap keputusan disertai catatan yang dapat dibaca pengguna.
function ReviewForm({ actions, onDecision, pending, initialNote = '' }) {
    const [note, setNote] = useState(initialNote);
    const [error, setError] = useState('');

    function submit(event) {
        event.preventDefault();
        const status = event.nativeEvent.submitter?.value;
        if (!Object.hasOwn(actions, status)) return;
        if (!note.trim()) {
            setError('Isi catatan sebelum mengirim keputusan.');
            return;
        }
        setError('');
        void onDecision(status, note.trim());
    }

    return (
        <form className="checkout-form" onSubmit={submit}>
            <label>Catatan untuk pengguna
                <textarea maxLength={500} rows={2} value={note} onChange={(event) => setNote(event.target.value)} disabled={pending} required />
            </label>
            {error && <p className="error" role="alert">{error}</p>}
            <div className="tool-actions">
                {Object.entries(actions).map(([status, label]) => (
                    <button key={status} type="submit" value={status} className={status === 'rejected' ? 'secondary' : undefined} disabled={pending}>{label}</button>
                ))}
            </div>
        </form>
    );
}

export default function AdminDashboard({ session, onLogout }) {
    const [data, setData] = useState(null);
    const [revision, setRevision] = useState(0);
    const [loading, setLoading] = useState(true);
    const [pending, setPending] = useState(false);
    const [loadError, setLoadError] = useState('');
    const [actionError, setActionError] = useState('');
    const [notice, setNotice] = useState('');
    const token = session.accessToken;

    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        Promise.all([listAdminPayments(token, signal), listAdminConsultations(token, signal)])
            .then(([payments, consultations]) => {
                if (!signal.aborted) setData({ payments: payments.data, consultations: consultations.data });
            })
            .catch((error) => {
                if (signal.aborted) return;
                if (error.status === 401) onLogout(true);
                else setLoadError(error.message);
            })
            .finally(() => { if (!signal.aborted) setLoading(false); });
        return () => controller.abort();
    }, [token, onLogout, revision]);

    // Naikkan revisi untuk membaca ulang antrean tanpa keluar dari dashboard.
    function refresh() {
        setLoading(true);
        setLoadError('');
        setActionError('');
        setRevision((value) => value + 1);
    }

    // Bedakan aksi yang mengubah antrean dari unduhan yang tidak mengubah status.
    async function run(action, message) {
        setPending(true);
        setActionError('');
        setNotice('');
        try {
            await action();
            if (message) {
                setNotice(message);
                refresh();
            }
        } catch (error) {
            if (error.status === 401) onLogout(true);
            else setActionError(error.message);
        } finally {
            setPending(false);
        }
    }

    return (
        <>
            <header className="topbar admin-header">
                <strong className="brand">BuktiRapi</strong>
                <span>{session.user.name}</span>
                <button type="button" className="secondary" onClick={() => onLogout()}>Keluar</button>
            </header>
            <main className="dashboard-content">
                <div className="page-heading">
                    <h1>Dashboard admin</h1>
                    <button type="button" className="secondary" disabled={loading || pending} onClick={refresh}>Muat ulang daftar</button>
                </div>
                {loading && <p role="status">Memuat antrean…</p>}
                {notice && <p className="notice" role="status">{notice}</p>}
                {loadError && <p className="error" role="alert">{loadError}</p>}
                {actionError && <p className="error" role="alert">{actionError}</p>}
                {!loadError && data && (
                    <>
                        <section className="admin-section" aria-labelledby="payment-heading">
                            <h2 id="payment-heading">Verifikasi pembayaran</h2>
                            {!data.payments.length && <p>Belum ada bukti pembayaran yang menunggu verifikasi.</p>}
                            {data.payments.map((payment) => (
                                <article className="panel admin-review" key={`${payment.caseId}:${payment.submittedAt}`}>
                                    <h3>#{payment.caseId} · {payment.title}</h3>
                                    <p>{payment.ownerName} · {payment.ownerEmail}</p>
                                    <p>{payment.packageCode === 'assist' ? 'Assist' : 'Basic'} · {rupiah.format(payment.amountIdr)}</p>
                                    <p>Dikirim {jakarta.format(new Date(payment.submittedAt.replace(' ', 'T') + 'Z'))} WIB</p>
                                    <button type="button" className="secondary tool-button" disabled={loading || pending}
                                        onClick={() => void run(async () => {
                                            const file = await downloadAdminProof(token, payment.caseId, payment.submittedAt);
                                            saveDownload(file, `bukti-pembayaran-${payment.caseId}${extensions[payment.proofMime]}`);
                                        })}>Unduh bukti pembayaran</button>
                                    <ReviewForm actions={paymentActions} pending={loading || pending}
                                        onDecision={(status, note) => run(() => decideAdminPayment(token, payment.caseId, {
                                            submittedAt: payment.submittedAt, status, note,
                                        }), status === 'verified' ? 'Pembayaran disetujui. Dossier sudah dapat diunduh.' : 'Pembayaran ditolak. Pengguna dapat mengirim bukti baru.')} />
                                </article>
                            ))}
                        </section>
                        <section className="admin-section" aria-labelledby="consultation-admin-heading">
                            <h2 id="consultation-admin-heading">Permohonan konsultasi</h2>
                            {!data.consultations.length && <p>Belum ada permohonan konsultasi.</p>}
                            {data.consultations.map((item) => {
                                const actions = item.status === 'in_progress'
                                    ? { completed: consultationActions.completed, rejected: consultationActions.rejected }
                                    : consultationActions;
                                return (
                                    <article className="panel admin-review" key={`${item.caseId}:${item.status}`}>
                                        <h3>#{item.caseId} · {item.title}</h3>
                                        <p>{item.ownerName} · {item.ownerEmail}</p>
                                        {item.whatsapp && <p>WhatsApp pemohon: {item.whatsapp}</p>}
                                        <p><strong>{consultationStatuses[item.status]}</strong> · Usulan jadwal: {item.preferredAt.slice(0, 16)} WIB</p>
                                        <p className="admin-description">{item.description}</p>
                                        {item.status === 'submitted' || item.status === 'in_progress' ? (
                                            <ReviewForm actions={actions} pending={loading || pending} initialNote={item.adminNote ?? ''}
                                                onDecision={(status, note) => run(() => decideAdminConsultation(token, item.caseId, {
                                                    previousStatus: item.status, status, note,
                                                }), 'Status konsultasi diperbarui.')} />
                                        ) : item.adminNote && <p>Catatan: {item.adminNote}</p>}
                                    </article>
                                );
                            })}
                        </section>
                    </>
                )}
            </main>
        </>
    );
}
