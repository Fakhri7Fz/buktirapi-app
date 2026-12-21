// Halaman penerima hanya memuat PDF yang diizinkan token sementara.
import { useEffect, useRef, useState } from 'react';
import { openSharedDossier } from '../services/api.js';

export default function LawyerAccess({ token }) {
    const [url, setUrl] = useState(null);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');
    const request = useRef(null);

    useEffect(() => () => request.current?.abort(), []);
    useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

    // Minta PDF melalui API dengan token tautan, lalu tampilkan hasilnya melalui URL lokal.
    async function open() {
        const controller = new AbortController();
        request.current = controller;
        setPending(true);
        setError('');
        try {
            const pdf = await openSharedDossier(token, controller.signal);
            if (!controller.signal.aborted) setUrl(URL.createObjectURL(pdf));
        } catch (err) {
            if (!controller.signal.aborted) setError(err.message);
        } finally {
            if (!controller.signal.aborted) setPending(false);
        }
    }

    return (
        <main className="shared-dossier">
            <section className="panel case-tool" aria-labelledby="shared-title">
                <strong className="brand">BuktiRapi</strong>
                <h1 id="shared-title">Dossier yang dibagikan</h1>
                {error && <p className="error" role="alert">{error}</p>}
                {!url
                    ? <button type="button" className="tool-button" onClick={open} disabled={pending}>{pending ? 'Memeriksa tautan…' : 'Lihat dossier PDF'}</button>
                    : <>
                        <iframe title="Dossier PDF" src={url} />
                        <a href={url} target="_blank" rel="noreferrer">Buka PDF di tab baru</a>
                    </>}
            </section>
        </main>
    );
}
