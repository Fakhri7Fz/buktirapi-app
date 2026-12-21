// Checkout dimulai di Summary dan hanya membuka unduhan setelah verifikasi.
import { useState } from 'react';
import { chooseDossierPackage, downloadDossier, uploadPaymentProof } from '../services/api.js';
import { dossierPackages } from '../services/dossierPackages.js';
import { saveDownload } from '../services/download.js';
import PaymentQris from '../components/PaymentQris.jsx';

export default function Summary({ currentCase, token, onLogout, checkout }) {
    const [choosing, setChoosing] = useState(false);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');
    const order = checkout.data?.order;
    const owner = currentCase.accessRole === 'owner';
    const paid = order?.status === 'verified';
    const canSubmitProof = order?.status === 'awaiting_proof' || order?.status === 'rejected';
    const selectedPackage = dossierPackages.find(({ code }) => code === order?.packageCode);

    // Bagikan status pemrosesan dan penanganan sesi kedaluwarsa untuk aksi checkout.
    async function run(action) {
        setPending(true);
        setError('');
        try {
            await action();
        } catch (err) {
            if (err.status === 401) onLogout(true);
            else setError(err.message);
        } finally {
            setPending(false);
        }
    }

    // Server menentukan nominal; browser hanya mengirim kode paket.
    function choose(event) {
        event.preventDefault();
        const packageCode = new FormData(event.currentTarget).get('packageCode');
        void run(async () => {
            await chooseDossierPackage(token, currentCase.id, packageCode);
            setChoosing(false);
            checkout.refresh();
        });
    }

    // Ambil berkas tanpa mengubah byte agar bukti dapat diperiksa admin.
    function upload(event) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        void run(async () => {
            await uploadPaymentProof(token, currentCase.id, form);
            checkout.refresh();
        });
    }

    // Klik pertama membuka pilihan paket; unduhan hanya berjalan jika status terakhir terverifikasi.
    function download() {
        if (!paid) {
            setChoosing(true);
            return;
        }
        void run(async () => {
            const blob = await downloadDossier(token, currentCase.id);
            saveDownload(blob, `dossier-perkara-${currentCase.id}.pdf`);
        });
    }

    return (
        <section id="summary" className="panel case-tool" aria-labelledby="summary-title">
            <h2 id="summary-title">Summary</h2>
            <p>Dossier PDF untuk <strong>{currentCase.title}</strong> memuat ringkasan perkara, metadata dan SHA-256 bukti, serta kronologi dengan referensi bukti pendukung.</p>
            {error && <p className="error" role="alert">{error}</p>}
            {checkout.loading && <p role="status">Memuat status pembayaran…</p>}
            {checkout.error && <p className="error" role="alert">{checkout.error}</p>}
            {!checkout.loading && !checkout.error && <>
                {(paid || (owner && !order && !choosing)) && (
                    <button type="button" className="tool-button" disabled={pending} onClick={download}>Unduh dossier PDF</button>
                )}
                {!paid && !owner && <p>Pemilik perkara perlu menyelesaikan pembayaran sebelum dossier dapat diunduh.</p>}
                {owner && order?.status === 'under_review' && <p className="notice" role="status">Bukti pembayaran diterima dan menunggu verifikasi.</p>}
                {owner && paid && <p className="notice" role="status">Pembayaran {selectedPackage?.name} terverifikasi. {order.packageCode === 'assist' && <a href="#connect-lawyer">Ajukan konsultasi</a>}</p>}
                {owner && paid && order.reviewNote && <p>Catatan admin: {order.reviewNote}</p>}
                {owner && order?.status === 'rejected' && <p className="error" role="status">Bukti pembayaran ditolak. {order.reviewNote || 'Silakan unggah ulang bukti pembayaran.'}</p>}
                {owner && choosing && (!order || canSubmitProof) && (
                    <form className="checkout-form" onSubmit={choose}>
                        <fieldset className="checkout-options" disabled={pending}>
                            <legend>Pilih paket untuk perkara ini</legend>
                            {dossierPackages.map(({ code, name, subtitle, price, description }) => (
                                <label key={code} className="checkout-option">
                                    <input type="radio" name="packageCode" value={code} defaultChecked={code === (order?.packageCode ?? 'basic')} required />
                                    <span><strong>{name} / {subtitle} — {price}</strong><br />{description}</span>
                                </label>
                            ))}
                        </fieldset>
                        <button type="submit" className="tool-button" disabled={pending}>Lanjut ke pembayaran</button>
                    </form>
                )}
                {owner && canSubmitProof && !choosing && (
                    <form className="checkout-form" onSubmit={upload}>
                        <p><strong>{selectedPackage?.name}</strong> · Rp{order.amountIdr.toLocaleString('id-ID')}</p>
                        <PaymentQris caseId={currentCase.id} token={token} onLogout={onLogout} />
                        <input type="hidden" name="packageCode" value={order.packageCode} />
                        <label>Bukti pembayaran (JPG, PNG, atau PDF; maks. 2 MiB)
                            <input type="file" name="proof" accept=".jpg,.jpeg,.png,.pdf" required />
                        </label>
                        <div className="tool-actions">
                            <button type="submit" disabled={pending}>Kirim bukti pembayaran</button>
                            <button type="button" className="secondary" disabled={pending} onClick={() => setChoosing(true)}>Ganti paket</button>
                        </div>
                    </form>
                )}
            </>}
            {(checkout.error || (order && !paid)) && (
                <button type="button" className="secondary tool-button" disabled={pending || checkout.loading} onClick={checkout.refresh}>Cek status pembayaran</button>
            )}
        </section>
    );
}
