// Ambil gambar QRIS lewat API agar permintaan membawa token akun.
import { useEffect, useState } from 'react';
import { getPaymentQris } from '../services/api.js';

export default function PaymentQris({ caseId, token, onLogout }) {
    const [image, setImage] = useState(null);
    const [error, setError] = useState('');

    useEffect(() => {
        const request = new AbortController();
        let objectUrl;
        getPaymentQris(token, caseId, request.signal)
            .then((blob) => {
                if (request.signal.aborted) return;
                objectUrl = URL.createObjectURL(blob);
                setImage(objectUrl);
            })
            .catch((err) => {
                if (request.signal.aborted) return;
                if (err.status === 401) onLogout(true);
                else setError(err.message);
            });
        // Saat pengguna berpindah perkara atau keluar, hentikan permintaan dan bebaskan URL lokal.
        return () => {
            request.abort();
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, [token, caseId, onLogout]);

    if (error) return <p className="notice" role="status">{error} Jangan transfer jika QRIS tidak tampil.</p>;
    if (!image) return <p role="status">Memuat kode QRIS…</p>;

    return (
        <>
            <img className="checkout-qris" src={image} alt="Kode QRIS pembayaran BuktiRapi"
                onError={() => setError('Gambar QRIS tidak dapat dibuka.')} />
            <p>Pindai QRIS dan pastikan nominalnya sesuai dengan pesanan di atas. Unggah bukti setelah membayar; admin akan memeriksanya secara manual.</p>
        </>
    );
}
