// Pencarian dan filter bekerja pada daftar bukti dari perkara aktif.
import { useState } from 'react';
import { saveEvidenceLabels } from '../services/api.js';

export default function Organizer({ caseId, token, onLogout, resource }) {
    const { data, error, loading, refresh } = resource;
    const [query, setQuery] = useState('');
    const [category, setCategory] = useState('');
    const [tag, setTag] = useState('');
    const [editingId, setEditingId] = useState(null);
    const [saving, setSaving] = useState(false);
    const [notice, setNotice] = useState('');
    const [saveError, setSaveError] = useState('');

    const evidences = data?.evidences ?? [];
    const tagOptions = [...new Set(evidences.flatMap((item) => item.tags))].sort();
    const keyword = query.trim().toLocaleLowerCase('id');
    const filtered = evidences.filter((item) => (
        (!category || category === (item.categoryId === null ? 'none' : String(item.categoryId)))
        && (!tag || item.tags.includes(tag))
        && (!keyword || [item.originalName, item.category, item.source, item.notes, ...item.tags]
            .some((value) => value?.toLocaleLowerCase('id').includes(keyword)))
    ));

    // Kirim label sebagai satu perubahan agar kategori, catatan, dan tag tetap sinkron.
    async function save(event, evidenceId) {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        const tags = fields.get('tags').split(',').map((value) => value.trim()).filter(Boolean);
        setSaveError('');
        setNotice('');
        setSaving(true);
        try {
            await saveEvidenceLabels(token, caseId, evidenceId, {
                categoryId: Number(fields.get('categoryId')),
                notes: fields.get('notes'),
                tags,
            });
            setEditingId(null);
            setNotice('Kategori, tag, dan catatan tersimpan.');
            refresh();
        } catch (err) {
            if (err.status === 401) onLogout(true);
            else setSaveError(err.message);
        } finally {
            setSaving(false);
        }
    }

    return (
        <section id="organizer" className="panel case-tool" aria-labelledby="organizer-title">
            <h2 id="organizer-title">Organizer</h2>
            {notice && <p className="notice" role="status">{notice}</p>}
            {error && <div><p className="error" role="alert">{error}</p><button type="button" className="secondary" onClick={refresh}>Muat ulang Organizer</button></div>}
            {loading && <p role="status">Memuat Organizer…</p>}
            {data && !error && <>
                <div className="tool-fields">
                    <label>Cari bukti<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
                    <label>Filter kategori<select value={category} onChange={(event) => setCategory(event.target.value)}>
                        <option value="">Semua kategori</option>
                        <option value="none">Tanpa kategori</option>
                        {data.categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                    </select></label>
                    <label>Filter tag<select value={tag} onChange={(event) => setTag(event.target.value)}>
                        <option value="">Semua tag</option>
                        {tag && !tagOptions.includes(tag) && <option value={tag}>{tag}</option>}
                        {tagOptions.map((item) => <option key={item}>{item}</option>)}
                    </select></label>
                </div>
                {!filtered.length && <p>{evidences.length ? 'Tidak ada bukti yang cocok dengan filter.' : 'Belum ada bukti. Tambahkan berkas melalui Vault.'}</p>}
                <ul className="tool-list">
                    {filtered.map((item) => (
                        <li key={item.id} className="tool-row">
                            <div className="tool-row-heading">
                                <h3>{item.originalName}</h3>
                                {editingId !== item.id && <button type="button" className="secondary" disabled={saving || loading}
                                    onClick={() => { setEditingId(item.id); setSaveError(''); setNotice(''); }}>Ubah label</button>}
                            </div>
                            {editingId === item.id
                                ? <form onSubmit={(event) => save(event, item.id)}>
                                    <fieldset className="tool-form" disabled={saving}>
                                        <label>Kategori<select name="categoryId" defaultValue={item.categoryId ?? ''} required>
                                            <option value="">Pilih kategori</option>
                                            {data.categories.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
                                        </select></label>
                                        <label>Tag (pisahkan dengan koma)<input name="tags" defaultValue={item.tags.join(', ')} maxLength={744} required /></label>
                                        <div className="tool-form-field">
                                            <label htmlFor={`notes-${item.id}`}>Catatan</label>
                                            <textarea id={`notes-${item.id}`} name="notes" rows={3} maxLength={2000} defaultValue={item.notes ?? ''} required />
                                        </div>
                                        {saveError && <p className="error" role="alert">{saveError}</p>}
                                        <div className="actions">
                                            <button type="submit">{saving ? 'Menyimpan…' : 'Simpan label'}</button>
                                            <button type="button" className="secondary" onClick={() => setEditingId(null)}>Batal</button>
                                        </div>
                                    </fieldset>
                                </form>
                                : <>
                                    <p>{item.category ?? 'Tanpa kategori'}</p>
                                    {item.tags.length > 0 && <ul className="tag-list" aria-label="Tag bukti">
                                        {item.tags.map((value) => <li key={value}>{value}</li>)}
                                    </ul>}
                                    {item.notes && <p className="tool-note">{item.notes}</p>}
                                </>}
                        </li>
                    ))}
                </ul>
            </>}
        </section>
    );
}
