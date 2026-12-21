// Dashboard memilih perkara aktif dari hasil API dan memuat ulang saat diminta.
import { useEffect, useRef, useState } from 'react';
import Sidebar from '../components/Sidebar.jsx';
import CaseForm from '../components/CaseForm.jsx';
import CaseWorkspace from '../components/CaseWorkspace.jsx';
import Workspace from './Workspace.jsx';
import { createCase, getWorkspace, listCases } from '../services/api.js';
import useCaseData from '../services/useCaseData.js';

const rupiah = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });

export default function Dashboard({ session, onLogout }) {
    const [cases, setCases] = useState([]);
    const [selectedId, setSelectedId] = useState(null);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [revision, setRevision] = useState(0);
    const [showForm, setShowForm] = useState(false);
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState('');
    const drawer = useRef(null);
    const token = session.accessToken;
    const workspace = useCaseData(getWorkspace, token, session.user.id, onLogout);

    useEffect(() => {
        const request = new AbortController();
        listCases(token, request.signal)
            .then(({ data }) => setCases(data))
            .catch((error) => {
                if (request.signal.aborted) return;
                if (error.status === 401) onLogout(true);
                else setLoadError(error.message);
            })
            .finally(() => {
                if (!request.signal.aborted) setLoading(false);
            });
        return () => request.abort();
    }, [token, onLogout, revision]);

    // Pilih perkara baru langsung dari hasil API agar pengguna dapat mulai menyusunnya.
    async function saveCase(fields) {
        setSaveError('');
        setSaving(true);
        try {
            const { data } = await createCase(token, fields);
            setCases((current) => [data, ...current]);
            setSelectedId(data.id);
            setShowForm(false);
        } catch (error) {
            if (error.status === 401) onLogout(true);
            else setSaveError(error.message);
        } finally {
            setSaving(false);
        }
    }

    const activeCases = cases.filter((item) => item.status === 'active');
    const ownedCases = activeCases.filter((item) => item.accessRole === 'owner');
    const selected = activeCases.find((item) => item.id === selectedId) ?? activeCases[0];
    // Ruang kerja lama tetap bisa digunakan oleh pemilik dan anggota yang sudah memiliki akses.
    const workspaceVisible = workspace.data?.canManage || Boolean(workspace.data?.joined.length);
    const sidebar = { cases: activeCases, selectedId: selected?.id, workspaceVisible,
        canShare: selected?.accessRole === 'owner', onSelect: setSelectedId, onLogout };

    return (
        <div className="workspace">
            <aside className="desktop-sidebar"><Sidebar {...sidebar} id="desktop-case" /></aside>
            <dialog ref={drawer} className="drawer" aria-label="Menu aplikasi" onClick={(event) => {
                if (event.target === event.currentTarget) drawer.current.close();
            }}>
                <Sidebar {...sidebar} id="mobile-case" onClose={() => drawer.current.close()} />
            </dialog>
            <main id="dashboard" className="dashboard">
                <header className="topbar">
                    <button type="button" className="secondary menu-button" aria-haspopup="dialog" onClick={() => drawer.current.showModal()}>Menu</button>
                    <span>{session.user.name}</span>
                </header>
                <div className="dashboard-content">
                    <div className="page-heading">
                        <div><h1>Dashboard perkara</h1><p>Ringkasan untuk perkara yang sedang Anda kelola.</p></div>
                        <button type="button" disabled={loading || Boolean(loadError) || showForm}
                            onClick={() => { setSaveError(''); setShowForm(true); }}>Buat perkara</button>
                    </div>
                    {loading && <p role="status">Memuat perkara…</p>}
                    {loadError && (
                        <div className="panel">
                            <p className="error" role="alert">{loadError}</p>
                            <button type="button" className="secondary" onClick={() => {
                                setLoadError(''); setLoading(true); setRevision((value) => value + 1);
                            }}>Coba lagi</button>
                        </div>
                    )}
                    {!loading && !loadError && (
                        <section className="panel case-panel" aria-label="Ringkasan perkara aktif">
                            <p className="case-label">Perkara aktif</p>
                            <h2>{selected?.title ?? 'Belum ada perkara aktif'}</h2>
                            {selected && (
                                <dl>
                                    <div><dt>Perkiraan kerugian</dt><dd>{selected.lossAmountIdr === null ? 'Belum diisi' : rupiah.format(selected.lossAmountIdr)}</dd></div>
                                    <div><dt>Jumlah perkara aktif</dt><dd>{activeCases.length}</dd></div>
                                </dl>
                            )}
                        </section>
                    )}
                    {saveError && <p className="error" role="alert">{saveError}</p>}
                    {showForm && <CaseForm onSubmit={saveCase} pending={saving} onCancel={() => { setShowForm(false); setSaveError(''); }} />}
                    {!loading && !loadError && selected && (
                        <CaseWorkspace key={selected.id} currentCase={selected} token={token} onLogout={onLogout} />
                    )}
                    {workspaceVisible && <Workspace resource={workspace} cases={ownedCases} token={token} onLogout={onLogout} />}
                </div>
            </main>
        </div>
    );
}
