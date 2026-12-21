// Form masuk meneruskan sesi ke App setelah backend memverifikasi akun.
import { useState } from 'react';
import { login, register } from '../services/api.js';
import { PublicFooter, PublicHeader } from './Landing.jsx';

export default function Auth({ onLogin, notice, mode, onMode }) {
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');
    const creating = mode === 'register';

    // Ubah nilai checkbox menjadi boolean sesuai kontrak pendaftaran.
    async function submit(event) {
        event.preventDefault();
        const fields = Object.fromEntries(new FormData(event.currentTarget));
        if (creating) fields.privacyAccepted = fields.privacyAccepted === 'on';
        setError('');
        setPending(true);
        try {
            onLogin(await (creating ? register(fields) : login(fields)));
        } catch (err) {
            setError(err.message);
        } finally {
            setPending(false);
        }
    }

    return (
        <div className="landing">
            <PublicHeader onMode={onMode} />
            <main className="auth">
                <section className="auth-intro">
                    <div>
                        <h1>Kelola perkara Anda</h1>
                        <p>Atur bukti digital dan susun kronologi setiap perkara dalam satu tempat.</p>
                    </div>
                </section>
                <section className="auth-main" aria-labelledby="login-heading">
                    <form className="panel auth-form" onSubmit={submit}>
                        <h2 id="login-heading">{creating ? 'Buat akun' : 'Masuk'}</h2>
                        {notice && <p className="notice" role="status">{notice}</p>}
                        {error && <p className="error" role="alert">{error}</p>}
                        {creating && <label>Nama<input name="name" autoComplete="name" maxLength={120} required /></label>}
                        <label>Email<input name="email" type="email" autoComplete="username" maxLength={254} required /></label>
                        {creating && <label>Nomor HP<input name="phone" type="tel" autoComplete="tel" maxLength={24} required /></label>}
                        <label>Kata sandi<input name="password" type="password" autoComplete={creating ? 'new-password' : 'current-password'}
                            minLength={creating ? 12 : undefined} maxLength={1024} required /></label>
                        {creating && <>
                            <p>Gunakan minimal 12 karakter.</p>
                            <details className="privacy">
                                <summary>Kebijakan privasi</summary>
                                <p>Nama, email, dan nomor HP digunakan untuk mengelola akun serta menghubungi Anda terkait permohonan layanan. Berkas perkara tidak dipublikasikan. Bukti pembayaran digunakan untuk verifikasi, dan ringkasan konsultasi digunakan untuk memproses permohonan Anda.</p>
                            </details>
                            <label className="privacy-check"><input type="checkbox" name="privacyAccepted" required /> Saya menyetujui kebijakan privasi.</label>
                        </>}
                        <button type="submit" disabled={pending}>{pending ? 'Memproses…' : creating ? 'Daftar' : 'Masuk'}</button>
                        <button type="button" className="secondary" onClick={() => onMode(creating ? 'login' : 'register')}>
                            {creating ? 'Sudah punya akun? Masuk' : 'Buat akun'}
                        </button>
                    </form>
                </section>
            </main>
            <PublicFooter />
        </div>
    );
}
