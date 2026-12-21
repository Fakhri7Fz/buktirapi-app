// Ubah nominal dari input menjadi angka sesuai kontrak API.
export default function CaseForm({ onSubmit, onCancel, pending }) {
    function submit(event) {
        event.preventDefault();
        const { title, description, lossAmountIdr } = Object.fromEntries(new FormData(event.currentTarget));
        onSubmit({ title, description, lossAmountIdr: lossAmountIdr === '' ? null : Number(lossAmountIdr) });
    }

    return (
        <form className="panel case-form" onSubmit={submit}>
            <h2>Perkara baru</h2>
            <fieldset disabled={pending}>
                <label>Judul perkara<input name="title" maxLength={160} required /></label>
                <label>Deskripsi <span>(opsional)</span><textarea name="description" maxLength={2000} rows={3} /></label>
                <label>Kerugian dalam rupiah <span>(opsional)</span><input name="lossAmountIdr" type="number" min="0" max="4294967295" step="1" /></label>
                <div className="actions">
                    <button type="submit">{pending ? 'Menyimpan…' : 'Simpan perkara'}</button>
                    <button type="button" className="secondary" onClick={onCancel}>Batal</button>
                </div>
            </fieldset>
        </form>
    );
}
