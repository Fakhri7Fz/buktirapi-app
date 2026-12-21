// Vault dimuat ulang ketika perkara berganti. Hasil unggah langsung ditambahkan ke daftar.
import { useEffect, useState } from 'react';
import { downloadEvidence, listEvidences, uploadEvidence } from '../services/api.js';
import { saveDownload } from '../services/download.js';

const maxFileSize = 25 * 1024 * 1024;
const number = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });
const dateTime = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' });

function formatSize(bytes) {
    if (bytes < 1024) return `${number.format(bytes)} B`;
    if (bytes < 1024 ** 2) return `${number.format(bytes / 1024)} KiB`;
    return `${number.format(bytes / 1024 ** 2)} MiB`;
}

export default function Vault({ currentCase, token, onLogout, onEvidenceAdded }) {
    const [evidences, setEvidences] = useState([]);
    const [revision, setRevision] = useState(0);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [uploading, setUploading] = useState(false);
    const [downloading, setDownloading] = useState(null);
    const [message, setMessage] = useState('');
    const [actionError, setActionError] = useState('');

    useEffect(() => {
        const request = new AbortController();
        listEvidences(token, currentCase.id, request.signal)
            .then(({ data }) => setEvidences(data))
            .catch((error) => {
                if (request.signal.aborted) return;
                if (error.status === 401) onLogout(true);
                else setLoadError(error.message);
            })
            .finally(() => {
                if (!request.signal.aborted) setLoading(false);
            });
        return () => request.abort();
    }, [currentCase.id, token, onLogout, revision]);

    // Hilangkan metadata opsional yang kosong sebelum mengirim multipart.
    async function submit(event) {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        const file = data.get('file');
        setActionError('');
        setMessage('');
        if (!file?.size || file.size > maxFileSize) {
            setActionError('Pilih berkas nonkosong dengan ukuran maksimal 25 MiB.');
            return;
        }
        for (const field of ['evidenceDate', 'source', 'notes']) {
            if (!data.get(field)?.trim()) data.delete(field);
        }
        setUploading(true);
        try {
            const { data: evidence } = await uploadEvidence(token, currentCase.id, data);
            setEvidences((current) => [evidence, ...current]);
            onEvidenceAdded();
            setMessage(`${evidence.originalName} berhasil diunggah.`);
            form.reset();
        } catch (error) {
            if (error.status === 401) onLogout(true);
            else setActionError(error.message);
        } finally {
            setUploading(false);
        }
    }

    async function download(evidence) {
        setActionError('');
        setDownloading(evidence.id);
        try {
            // Pakai fetch agar permintaan unduh tetap membawa token perkara.
            const blob = await downloadEvidence(token, currentCase.id, evidence.id);
            saveDownload(blob, evidence.originalName);
        } catch (error) {
            if (error.status === 401) onLogout(true);
            else setActionError(error.message);
        } finally {
            setDownloading(null);
        }
    }

    return (
        <section id="vault" className="panel vault" aria-labelledby="vault-title">
            <header>
                <h2 id="vault-title">Vault bukti</h2>
                <p>{currentCase.title}</p>
            </header>
            <form className="evidence-form" onSubmit={submit}>
                <fieldset disabled={uploading || loading || Boolean(loadError)}>
                    <legend>Unggah bukti</legend>
                    <label>Berkas<input type="file" name="file" accept=".jpg,.jpeg,.png,.pdf,.mp4,.txt" aria-describedby="file-rules" required /></label>
                    <p id="file-rules">JPG, PNG, PDF, MP4, atau TXT UTF-8. Maksimal 25 MiB per berkas.</p>
                    <div className="evidence-fields">
                        <label>Tanggal bukti (opsional)<input type="date" name="evidenceDate" min="1000-01-01" max="9999-12-31" /></label>
                        <label>Sumber (opsional)<input name="source" maxLength={160} placeholder="Contoh: mutasi rekening" /></label>
                    </div>
                    <label>Catatan (opsional)<textarea name="notes" rows={2} maxLength={2000} /></label>
                    <button type="submit">{uploading ? 'Mengunggah…' : 'Unggah bukti'}</button>
                </fieldset>
            </form>
            {message && <p className="notice" role="status">{message}</p>}
            {actionError && <p className="error" role="alert">{actionError}</p>}
            <section className="evidence-list" aria-labelledby="evidence-list-heading">
                <h3 id="evidence-list-heading">Daftar bukti</h3>
                {loading && <p role="status">Memuat bukti…</p>}
                {loadError && <>
                    <p className="error" role="alert">{loadError}</p>
                    <button type="button" className="secondary" onClick={() => {
                        setLoadError(''); setLoading(true); setRevision((value) => value + 1);
                    }}>Muat ulang bukti</button>
                </>}
                {!loading && !loadError && (evidences.length === 0
                    ? <p>Belum ada bukti untuk perkara ini.</p>
                    : <ul>
                        {evidences.map((evidence) => (
                            <li className="evidence-row" id={`bukti-${evidence.id}`} key={evidence.id}>
                                <div className="evidence-row-title">
                                    <h4>{evidence.originalName}</h4>
                                    <button type="button" className="secondary" disabled={downloading !== null}
                                        aria-label={`Unduh ${evidence.originalName}`} onClick={() => download(evidence)}>
                                        {downloading === evidence.id ? 'Mengunduh…' : 'Unduh'}
                                    </button>
                                </div>
                                <dl className="evidence-metadata">
                                    <div><dt>Ukuran</dt><dd>{formatSize(evidence.sizeBytes)}</dd></div>
                                    <div><dt>Waktu unggah</dt><dd><time dateTime={evidence.uploadedAt}>{dateTime.format(new Date(evidence.uploadedAt))} WIB</time></dd></div>
                                    <div className="evidence-hash"><dt>SHA-256</dt><dd><code>{evidence.sha256}</code></dd></div>
                                </dl>
                            </li>
                        ))}
                    </ul>)}
            </section>
        </section>
    );
}
