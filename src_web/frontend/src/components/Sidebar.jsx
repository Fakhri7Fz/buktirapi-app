// Tampilan desktop dan panel ponsel berbagi pemilih perkara yang sama.
export default function Sidebar({ cases, selectedId, workspaceVisible, canShare, onSelect, onLogout, id, onClose }) {
    return (
        <div className="sidebar-content">
            <div className="sidebar-header">
                <strong className="brand">BuktiRapi</strong>
                {onClose && <button type="button" className="light-button" onClick={onClose}>Tutup</button>}
            </div>
            <label htmlFor={id}>Perkara aktif</label>
            <select id={id} value={selectedId ?? ''} disabled={cases.length === 0}
                onChange={(event) => onSelect(Number(event.target.value))}>
                {cases.length === 0 && <option value="">Belum ada perkara aktif</option>}
                {cases.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
            </select>
            <nav aria-label="Navigasi aplikasi">
                <a href="#dashboard" aria-current="page" onClick={onClose}>Dashboard</a>
                {selectedId && <a href="#vault" onClick={onClose}>Vault</a>}
                {selectedId && <a href="#organizer" onClick={onClose}>Organizer</a>}
                {selectedId && <a href="#timeline" onClick={onClose}>Timeline</a>}
                {selectedId && <a href="#summary" onClick={onClose}>Summary</a>}
                {workspaceVisible && <a href="#workspace-team" onClick={onClose}>Ruang kerja</a>}
                {canShare && <a href="#connect-lawyer" onClick={onClose}>Connect Lawyer</a>}
            </nav>
            <button type="button" className="logout light-button" onClick={() => onLogout()}>Keluar</button>
        </div>
    );
}
