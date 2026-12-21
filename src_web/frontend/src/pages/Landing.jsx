// Halaman publik berbagi navigasi dan kontak yang sama sebelum pengguna masuk.
import { useState } from 'react';
import { dossierPackages } from '../services/dossierPackages.js';
import { adminWhatsAppNumber, adminWhatsAppUrl } from '../services/contact.js';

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
    return (
        <footer className="public-footer">
            <strong>BuktiRapi</strong>
            <address>
                <a href="mailto:salmanurarifin05@student.upi.edu">salmanurarifin05@student.upi.edu</a><br />
                Jl. Sersan Surip No. 164C–169A, Ledeng, Kota Bandung<br />
                <a href={adminWhatsAppUrl} target="_blank" rel="noopener noreferrer">WhatsApp: {adminWhatsAppNumber}</a>
            </address>
        </footer>
    );
}

// Logo produk menjadi fokus hero; header hanya memuat nama BuktiRapi.
function Home({ onMode }) {
    const [portraitUnavailable, setPortraitUnavailable] = useState(false);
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
                    <div className="lawyer-identity">
                        {portraitUnavailable
                            ? <div className="lawyer-initials" aria-hidden="true">FR</div>
                            : <img className="lawyer-portrait" src={`${import.meta.env.BASE_URL}assets/advokat/fajar-ramadhan.jpg`}
                                alt="Foto Fajar Ramadhan" width="84" height="84" loading="lazy"
                                onError={() => setPortraitUnavailable(true)} />}
                        <div>
                            <h3>Fajar Ramadhan, S.H., M.H.</h3>
                            <p>PERADI · Kota Bandung</p>
                            <a href="mailto:ramadhanfajar081@gmail.com">ramadhanfajar081@gmail.com</a>
                        </div>
                    </div>
                    <p>Spesialis perkara ketenagakerjaan, bisnis, dan pertanahan.</p>
                    <div className="lawyer-details">
                        <div>
                            <h4>Pendidikan</h4>
                            <ul>
                                <li>S1 Universitas Islam Bandung — lulus 2019</li>
                                <li>Pendidikan advokat — 2019</li>
                                <li>S2 Universitas Padjadjaran — lulus 2023</li>
                            </ul>
                        </div>
                        <div>
                            <h4>Pengalaman</h4>
                            <ul>
                                <li>IHSG Lawfirm — Managing Partner, 2021–sekarang</li>
                                <li>Zarf Lawfirm — Associate, 2026–sekarang</li>
                            </ul>
                        </div>
                    </div>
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
