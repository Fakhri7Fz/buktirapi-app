// Muat ulang data perkara saat ada perubahan dan batalkan permintaan ketika pengguna berpindah perkara.
import { useEffect, useState } from 'react';

export default function useCaseData(load, token, caseId, onLogout) {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [revision, setRevision] = useState(0);

    useEffect(() => {
        const request = new AbortController();
        load(token, caseId, request.signal)
            .then(({ data: result }) => { if (!request.signal.aborted) setData(result); })
            .catch((err) => {
                if (request.signal.aborted) return;
                if (err.status === 401) onLogout(true);
                else setError(err.message);
            })
            .finally(() => { if (!request.signal.aborted) setLoading(false); });
        return () => request.abort();
    }, [load, token, caseId, onLogout, revision]);

    // Naikkan revisi agar data diminta lagi tanpa membongkar panel.
    function refresh() {
        setError('');
        setLoading(true);
        setRevision((value) => value + 1);
    }

    return { data, loading, error, refresh };
}
