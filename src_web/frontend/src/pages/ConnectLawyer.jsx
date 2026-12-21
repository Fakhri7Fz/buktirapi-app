// Tautan baru hanya tersedia pada sesi ini. Riwayat menampilkan status dan komisi.
import { useState } from 'react';
import { createLawyerShare, listLawyerShares, recordReferralFee, revokeLawyerShare } from '../services/api.js';
import useCaseData from '../services/useCaseData.js';

const expiry = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' });
const rupiah = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });
const statusName = { active: 'Aktif', expired: 'Kedaluwarsa', revoked: 'Dicabut' };

export default function ConnectLawyer({ caseId, allowReferral, token, onLogout }) {
    const { data, loading, error, refresh } = useCaseData(listLawyerShares, token, caseId, onLogout);
    const [share, setShare] = useState(null);
    const [notice, setNotice] = useState('');
    const [actionError, setActionError] = useState('');
    const [pending, setPending] = useState(false);

    async function run(action, success) {
        setPending(true);
        setActionError('');
        setNotice('');
        try {
            await action();
            setNotice(success);
            refresh();
        } catch (err) {
            if (err.status === 401) onLogout(true);
            else setActionError(err.message);
        } finally {
            setPending(false);
        }
    }

    // Bentuk tautan dari token yang hanya dikirim saat pembuatan.
    function create(event) {
        event.preventDefault();
        const form = event.currentTarget;
        const fields = new FormData(form);
        run(async () => {
            const { data: created } = await createLawyerShare(token, caseId, {
                recipient: fields.get('recipient'), expiresInHours: Number(fields.get('expiresInHours')),
            });
            const url = new URL(window.location.pathname, window.location.origin);
            // Token di fragmen tidak ikut dikirim dalam URL permintaan HTTP.
            url.hash = `/lawyer/${created.token}`;
            setShare({ id: created.id, url: url.href });
            form.reset();
        }, 'Tautan dibuat.');
    }

    // Gunakan clipboard bila tersedia; tautan tetap bisa disalin manual jika gagal.
    async function copy() {
        try {
            await navigator.clipboard.writeText(share.url);
            setActionError('');
            setNotice('Tautan disalin.');
        } catch {
            setActionError('Pilih dan salin tautan dari kolom di bawah.');
        }
    }

    function record(event, shareId) {
        event.preventDefault();
        const amountIdr = Number(new FormData(event.currentTarget).get('amount'));
        run(() => recordReferralFee(token, caseId, shareId, amountIdr), 'Komisi rujukan dicatat.');
    }

    return (
        <section id="connect-lawyer" className="panel case-tool" aria-labelledby="lawyer-title">
            <h2 id="lawyer-title">Connect Lawyer</h2>
            <p>Bagikan salinan dossier PDF kepada advokat atau LBH. Siapa pun yang memegang tautan dapat membaca salinan itu sampai tautan berakhir atau dicabut.</p>
            {notice && <p className="notice" role="status">{notice}</p>}
            {actionError && <p className="error" role="alert">{actionError}</p>}
            <form className="tool-row" onSubmit={create}>
                <div className="tool-fields">
                    <label>Nama advokat / LBH<input name="recipient" maxLength={120} required /></label>
                    <label>Masa akses<select name="expiresInHours" defaultValue="24">
                        <option value="1">1 jam</option><option value="24">24 jam</option>
                        <option value="72">3 hari</option><option value="168">7 hari</option>
                    </select></label>
                </div>
                <button type="submit" className="tool-button" disabled={pending || loading}>Buat tautan baca</button>
            </form>
            {share && <div className="tool-row share-link">
                <label>Tautan baru<input value={share.url} readOnly onFocus={(event) => event.currentTarget.select()} /></label>
                <button type="button" className="secondary tool-button" onClick={copy}>Salin tautan</button>
            </div>}
            <h3>Riwayat tautan</h3>
            {loading && <p role="status">Memuat riwayat tautan…</p>}
            {error && <div><p className="error" role="alert">{error}</p><button type="button" className="secondary" onClick={refresh}>Muat ulang riwayat</button></div>}
            {!loading && !error && !data?.length && <p>Belum ada tautan yang dibagikan.</p>}
            {data?.length > 0 && <ul className="tool-list">
                {data.map((item) => (
                    <li className="tool-row" key={item.id}>
                        <div className="tool-row-heading">
                            <div><h3>{item.recipient}</h3><p>{statusName[item.status]} · Berakhir {expiry.format(new Date(item.expiresAt))} WIB</p></div>
                            {item.status === 'active' && <button type="button" className="secondary" disabled={pending || loading}
                                onClick={() => run(async () => {
                                    await revokeLawyerShare(token, caseId, item.id);
                                    setShare((current) => current?.id === item.id ? null : current);
                                }, 'Tautan dicabut.')}>Cabut tautan</button>}
                        </div>
                        {allowReferral && <form className="tool-row" onSubmit={(event) => record(event, item.id)}>
                            <label>Komisi rujukan (rupiah)<input key={item.referralAmountIdr} name="amount" type="number" min="0" max="4294967295" step="1"
                                defaultValue={item.referralAmountIdr ?? ''} required /></label>
                            {item.referralAmountIdr !== null && <p>Tercatat {rupiah.format(item.referralAmountIdr)}</p>}
                            <button type="submit" className="secondary tool-button" disabled={pending || loading}>Catat komisi</button>
                        </form>}
                    </li>
                ))}
            </ul>}
        </section>
    );
}
