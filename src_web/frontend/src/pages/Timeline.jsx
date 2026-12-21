// Tanggal dan jam input tidak menggunakan waktu unggah bukti.
import { useState } from 'react';
import { createTimelineEvent, getTimeline } from '../services/api.js';
import useCaseData from '../services/useCaseData.js';

const calendar = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'UTC' });

export default function Timeline({ caseId, token, onLogout, evidenceResource }) {
    const { data, loading, error, refresh } = useCaseData(getTimeline, token, caseId, onLogout);
    const [showForm, setShowForm] = useState(false);
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState('');
    const [notice, setNotice] = useState('');
    const evidence = evidenceResource.data?.evidences ?? [];

    // Kirim tanggal dan jam seperti yang dimasukkan pengguna, bukan waktu unggah bukti.
    async function save(event) {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        const evidenceIds = fields.getAll('evidence').map(Number);
        if (!evidenceIds.length) {
            setSaveError('Pilih minimal satu bukti pendukung.');
            return;
        }
        setSaving(true);
        setSaveError('');
        try {
            await createTimelineEvent(token, caseId, {
                title: fields.get('title'),
                description: fields.get('description'),
                eventDate: fields.get('date'),
                eventTime: fields.get('time'),
                evidenceIds,
            });
            setShowForm(false);
            setNotice('Kejadian dan tautan bukti tersimpan.');
            refresh();
        } catch (err) {
            if (err.status === 401) onLogout(true);
            else setSaveError(err.message);
        } finally {
            setSaving(false);
        }
    }

    return (
        <section id="timeline" className="panel case-tool" aria-labelledby="timeline-title">
            <div className="tool-row-heading">
                <h2 id="timeline-title">Timeline</h2>
                {!showForm && <button type="button" onClick={() => { setShowForm(true); setNotice(''); setSaveError(''); }}>Catat kejadian</button>}
            </div>
            {notice && <p className="notice" role="status">{notice}</p>}
            {showForm && <form onSubmit={save}>
                <fieldset className="tool-form" disabled={saving}>
                    <label>Judul kejadian<input name="title" maxLength={160} required /></label>
                    <div className="tool-fields">
                        <label>Tanggal kejadian<input type="date" name="date" min="1000-01-01" max="9999-12-31" required /></label>
                        <label>Jam kejadian WIB<input type="time" name="time" required /></label>
                    </div>
                    <label>Uraian<textarea name="description" maxLength={2000} rows={3} required /></label>
                    <fieldset className="evidence-options">
                        <legend>Bukti pendukung (pilih minimal satu)</legend>
                        {evidenceResource.loading && <p role="status">Memuat pilihan bukti…</p>}
                        {evidenceResource.error && <button type="button" className="secondary" onClick={evidenceResource.refresh}>Muat ulang pilihan bukti</button>}
                        {!evidenceResource.loading && !evidenceResource.error && !evidence.length && <p><a href="#vault">Unggah bukti di Vault</a> sebelum mencatat kejadian.</p>}
                        {evidence.map((item) => (
                            <label key={item.id}><input type="checkbox" name="evidence" value={item.id} /> {item.originalName}</label>
                        ))}
                    </fieldset>
                    {saveError && <p className="error" role="alert">{saveError}</p>}
                    <div className="actions">
                        <button type="submit" disabled={evidenceResource.loading || Boolean(evidenceResource.error) || !evidence.length}>{saving ? 'Menyimpan…' : 'Simpan kejadian'}</button>
                        <button type="button" className="secondary" onClick={() => setShowForm(false)}>Batal</button>
                    </div>
                </fieldset>
            </form>}
            {loading && <p role="status">Memuat kronologi…</p>}
            {error && <div><p className="error" role="alert">{error}</p><button type="button" className="secondary" onClick={refresh}>Muat ulang Timeline</button></div>}
            {data && !error && (data.length ? (
                <ol className="tool-list timeline-list">
                    {data.map((event) => (
                        <li key={event.id} className="tool-row">
                            <p className="event-date"><time dateTime={event.eventDate}>{calendar.format(new Date(event.eventDate))}</time>
                                {event.eventTime && ` · ${event.eventTime.slice(0, 5)} WIB`}</p>
                            <h3>{event.title}</h3>
                            {event.description && <p className="tool-note">{event.description}</p>}
                            {event.evidences.length > 0 && <div>
                                <strong>Bukti pendukung</strong>
                                <ul className="event-links">
                                    {event.evidences.map((item) => (
                                        <li key={item.id}><a href={`#bukti-${item.id}`}>{item.originalName}</a></li>
                                    ))}
                                </ul>
                            </div>}
                        </li>
                    ))}
                </ol>
            ) : <p>Belum ada kejadian pada perkara ini.</p>)}
        </section>
    );
}
