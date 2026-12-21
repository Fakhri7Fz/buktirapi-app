// Halaman publik berbagi navigasi dan kontak yang sama sebelum pengguna masuk.
import { useState } from 'react';
import { dossierPackages } from '../services/dossierPackages.js';

const features = [
    ['Vault', 'Simpan berkas bukti beserta catatan hash SHA-256.'],
    ['Organizer', 'Kelompokkan bukti dengan kategori, tag, dan catatan.'],
    ['Timeline', 'Susun urutan kejadian dan tautkan bukti pendukung.'],
    ['Summary', 'Unduh dossier PDF berisi daftar bukti dan kronologi setelah pembayaran terverifikasi.'],
];
const pages = [
    ['beranda', 'Beranda'], ['tentang-layanan', 'Tentang Layanan'], ['tata-cara', 'Tata Cara'],
];

// Tetap tampilkan penanda teks sampai file logo resmi tersedia.
function PublicLogo({ filename, label, placeholder, className }) {
    const [unavailable, setUnavailable] = useState(false);
    if (unavailable) return <span className="logo-placeholder">{placeholder}</span>;
    return <img className={className} src={`${import.meta.env.BASE_URL}assets/brand/${filename}`} alt={label}
        onError={() => setUnavailable(true)} />;
}

export function PublicHeader({ page, onMode }) {
    return (
        <header className="landing-header">
            <a className="public-brand" href="#/beranda" onClick={() => onMode(null)} aria-label="BuktiRapi, Beranda">
                <PublicLogo filename="logo-upi.png" label="Universitas Pendidikan Indonesia" placeholder="UPI" className="public-logo" />
                <span className="brand">BuktiRapi</span>
            </a>
            <nav aria-label="Navigasi publik">
                {pages.map(([id, label]) => (
                    <a key={id} href={'#/' + id} aria-current={page === id ? 'page' : undefined} onClick={() => onMode(null)}>{label}</a>
                ))}
            </nav>
            <button type="button" className="secondary" onClick={() => onMode('login')}>Masuk</button>
        </header>
    );
}

export function PublicFooter() {
    return <footer className="public-footer"><strong>BuktiRapi</strong><address>Email: belum tersedia<br />Alamat: belum tersedia</address></footer>;
}

// Tampilkan identitas BuktiRapi di hero sementara header memuat identitas UPI.
function Home({ onMode }) {
    return (
        <>
            <section className="landing-hero">
                <div>
                    <h1>Rapikan bukti.<br />Susun perkara.</h1>
                    <p>Arsipkan bukti digital dan susun kronologi sebelum menyiapkan dossier perkara Anda.</p>
                    <button type="button" onClick={() => onMode('register')}>Daftar dan susun perkara</button>
                </div>
                <div className="landing-brand-visual">
                    <PublicLogo filename="logo-buktirapi.png" label="Logo BuktiRapi" placeholder="BuktiRapi" className="hero-logo" />
                </div>
            </section>
            <section className="landing-section">
                <h2>Advokat mitra</h2>
                <article className="lawyer-profile">
                    <div className="lawyer-photo" role="img" aria-label="Placeholder foto advokat" />
                    <div><h3>Nama advokat — placeholder</h3><p>Profil mitra konsultasi akan ditampilkan di sini.</p></div>
                </article>
            </section>
            <section className="landing-section">
                <h2>Empat fitur utama</h2>
                <div className="landing-grid">
                    {features.map(([name, description]) => <article key={name}><h3>{name}</h3><p>{description}</p></article>)}
                </div>
                <aside className="landing-disclaimer">
                    <h3>Disclaimer</h3>
                    <p>BuktiRapi membantu mengatur dokumen dan kronologi. Dossier tidak menggantikan nasihat advokat dan bukan jaminan bahwa bukti akan diterima dalam suatu proses hukum.</p>
                </aside>
            </section>
            <section className="landing-section">
                <h2>Paket layanan dossier</h2>
                <p>Pilih paket saat akan mengunduh dossier. Anda bisa menyusun perkara sebelum membayar.</p>
                <div className="landing-grid plan-grid">
                    {dossierPackages.map(({ code, name, subtitle, price, description }) => (
                        <article key={code}><h3>{name} / {subtitle}</h3><p className="plan-price">{price}</p><p>{description}</p></article>
                    ))}
                </div>
            </section>
        </>
    );
}

export default function Landing({ page, onMode }) {
    return (
        <div className="landing">
            <PublicHeader page={page} onMode={onMode} />
            <main key={page}>
                {page === 'beranda' && <Home onMode={onMode} />}
                {page === 'tentang-layanan' && (
                    <section className="landing-section public-content">
                        <h1>Tentang Layanan</h1>
                        <p>BuktiRapi membantu Anda menyimpan bukti digital, menyusun kronologi, dan menyiapkan dossier. Paket Assist juga membuka pengajuan konsultasi advokat.</p>
                        <h2>Visi</h2>
                        <p>Menjadi ekosistem pengelolaan bukti digital yang aman, terpercaya, dan terdepan bagi masyarakat serta profesional hukum di Indonesia.</p>
                        <h2>Misi</h2>
                        <ol>
                            <li>Membantu masyarakat mengelola, mengelompokkan, dan menyusun kronologi bukti secara sistematis.</li>
                            <li>Memfasilitasi akses konsultasi dan peninjauan hukum awal melalui layanan With Lawyer yang menghubungkan pengguna dengan advokat atau mitra hukum.</li>
                            <li>Menjamin keamanan, keteraturan, dan kerahasiaan dokumen digital pengguna melalui sistem pengelolaan data dan perlindungan informasi yang andal.</li>
                            <li>Mengedukasi masyarakat mengenai pentingnya kesiapan bukti dan kronologi sebagai langkah awal mencari keadilan.</li>
                            <li>Memberikan panduan praktis bagi masyarakat dalam menyusun dokumen pengaduan hukum awal secara mandiri dan terstruktur.</li>
                        </ol>
                    </section>
                )}
                {page === 'tata-cara' && (
                    <section className="landing-section public-content">
                        <h1>Tata Cara</h1>
                        <ol>
                            <li>Daftar atau masuk, lalu buat perkara dari Dashboard.</li>
                            <li>Unggah bukti di Vault, beri label di Organizer, dan tautkan bukti ke kejadian di Timeline.</li>
                            <li>Di Summary, pilih Basic atau Assist dan kirim bukti pembayaran sesuai petunjuk.</li>
                            <li>Unduh dossier setelah pembayaran terverifikasi. Jika memilih Assist, Anda juga dapat mengajukan konsultasi.</li>
                        </ol>
                        <button type="button" onClick={() => onMode('register')}>Buat akun</button>
                    </section>
                )}
            </main>
            <PublicFooter />
        </div>
    );
}
