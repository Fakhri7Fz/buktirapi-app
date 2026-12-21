// Pemilik mengatur keanggotaan dan akses perkara melalui dua tindakan terpisah.
import { useState } from 'react';
import { addWorkspaceMember, createWorkspace, removeWorkspaceMember, setWorkspaceCaseAccess } from '../services/api.js';

export default function Workspace({ resource, cases, token, onLogout }) {
    const { data, loading, error, refresh } = resource;
    const [pending, setPending] = useState(false);
    const [assignment, setAssignment] = useState(null);
    const [actionError, setActionError] = useState('');
    const [notice, setNotice] = useState('');

    // Setelah perubahan anggota atau akses, muat ulang data ruang kerja dari server.
    async function run(action, success, form, changedAccess = null) {
        setPending(true);
        setAssignment(changedAccess);
        setActionError('');
        setNotice('');
        try {
            await action();
            form?.reset();
            setNotice(success);
            refresh();
        } catch (err) {
            if (err.status === 401) onLogout(true);
            else setActionError(err.message);
        } finally {
            setPending(false);
        }
    }

    function submit(event, field, action, success) {
        event.preventDefault();
        const form = event.currentTarget;
        const value = new FormData(form).get(field);
        return run(() => action(token, value), success, form);
    }

    const disabled = pending || loading;
    return (
        <section id="workspace-team" className="panel case-tool" aria-labelledby="workspace-title">
            <h2 id="workspace-title">Ruang kerja Firm / Team</h2>
            {loading && <p role="status">Memuat ruang kerja…</p>}
            {error && <div><p className="error" role="alert">{error}</p><button type="button" className="secondary" onClick={refresh}>Muat ulang ruang kerja</button></div>}
            {notice && <p className="notice" role="status">{notice}</p>}
            {actionError && <p className="error" role="alert">{actionError}</p>}
            {data?.canManage && !data.owned && (
                <form className="tool-row" onSubmit={(event) => submit(event, 'name', createWorkspace, 'Ruang kerja dibuat.')}>
                    <label>Nama ruang kerja<input name="name" maxLength={120} required /></label>
                    <button type="submit" className="tool-button" disabled={disabled}>Buat ruang kerja</button>
                </form>
            )}
            {data?.owned && <>
                <h3>{data.owned.name}</h3>
                <form className="tool-row" onSubmit={(event) => submit(event, 'email', addWorkspaceMember, 'Anggota ditambahkan. Pilih perkara yang boleh diakses.')}>
                    <label>Email akun anggota<input name="email" type="email" maxLength={254} required /></label>
                    <button type="submit" className="tool-button" disabled={disabled}>Tambah anggota</button>
                </form>
                {!data.owned.members.length && <p>Belum ada anggota ruang kerja.</p>}
                <ul className="tool-list">
                    {data.owned.members.map((member) => (
                        <li key={member.id} className="tool-row">
                            <div className="tool-row-heading">
                                <div><h3>{member.name}</h3><p>{member.email}</p></div>
                                <button type="button" className="secondary" disabled={disabled}
                                    onClick={() => run(() => removeWorkspaceMember(token, member.id), 'Anggota dan akses ruang kerjanya dicabut.')}>
                                    Keluarkan anggota
                                </button>
                            </div>
                            <fieldset className="evidence-options" disabled={disabled}>
                                <legend>Akses perkara untuk {member.name}</legend>
                                {!cases.length && <p>Buat perkara aktif untuk memberi akses anggota.</p>}
                                {cases.map((item) => (
                                    <label key={item.id}>
                                        <input type="checkbox" checked={disabled && assignment?.memberId === member.id && assignment?.caseId === item.id
                                            ? assignment.enabled : member.caseIds.includes(item.id)} onChange={(event) => {
                                            const enabled = event.target.checked;
                                            run(() => setWorkspaceCaseAccess(token, member.id, item.id, enabled),
                                                enabled ? 'Akses perkara diberikan.' : 'Akses perkara dicabut.',
                                                null, { memberId: member.id, caseId: item.id, enabled });
                                        }} />
                                        {item.title}
                                    </label>
                                ))}
                            </fieldset>
                        </li>
                    ))}
                </ul>
            </>}
            {data?.joined.length > 0 && <div className="tool-row">
                <h3>Ruang kerja yang Anda ikuti</h3>
                <ul>{data.joined.map((workspace) => <li key={workspace.ownerId}>{workspace.name} · {workspace.ownerName}</li>)}</ul>
                <p>Pilih perkara yang diberikan kepada Anda dari pemilih perkara aktif.</p>
            </div>}
        </section>
    );
}
