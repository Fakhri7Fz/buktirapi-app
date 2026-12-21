// Sesi bertahan saat tab dimuat ulang dan dibersihkan ketika pengguna keluar.
import { useCallback, useState, useSyncExternalStore } from 'react';
import Auth from './pages/Auth.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Landing from './pages/Landing.jsx';
import LawyerAccess from './pages/LawyerAccess.jsx';

const sessionKey = 'buktirapi.session';

// Pulihkan sesi di tab ini hanya jika masa berlakunya belum habis.
function readSession() {
    try {
        const session = JSON.parse(sessionStorage.getItem(sessionKey));
        if (session?.accessToken && session?.user && session.expiresAt > Date.now()) return session;
        sessionStorage.removeItem(sessionKey);
    } catch {
        // Aplikasi tetap dapat digunakan jika penyimpanan tab tidak tersedia.
    }
    return null;
}

function subscribeToHash(callback) {
    window.addEventListener('hashchange', callback);
    return () => window.removeEventListener('hashchange', callback);
}

function readHash() {
    return window.location.hash;
}

export default function App() {
    const [session, setSession] = useState(readSession);
    const [notice, setNotice] = useState('');
    const [authMode, setAuthMode] = useState(null);
    const hash = useSyncExternalStore(subscribeToHash, readHash);
    const sharePrefix = '#/lawyer/';
    const page = hash === '#/tentang-layanan' || hash === '#/tata-cara' ? hash.slice(2) : 'beranda';

    // Simpan waktu kedaluwarsa absolut agar reload tab tidak memperpanjang sesi.
    function handleLogin(result) {
        const nextSession = { ...result, expiresAt: Date.now() + result.expiresIn * 1000 };
        try {
            sessionStorage.setItem(sessionKey, JSON.stringify(nextSession));
        } catch {
            // Sesi tetap aktif di memori.
        }
        setNotice('');
        setSession(nextSession);
    }

    const handleLogout = useCallback((expired = false) => {
        try {
            sessionStorage.removeItem(sessionKey);
        } catch {
            // Sesi aktif di memori tetap dihapus.
        }
        setNotice(expired ? 'Sesi berakhir. Silakan masuk kembali.' : '');
        setAuthMode(expired ? 'login' : null);
        setSession(null);
    }, []);

    if (hash.startsWith(sharePrefix)) return <LawyerAccess key={hash} token={hash.slice(sharePrefix.length)} />;
    if (session?.user.isAdmin) return <AdminDashboard session={session} onLogout={handleLogout} />;
    if (session) return <Dashboard session={session} onLogout={handleLogout} />;
    if (authMode) {
        return <Auth key={authMode} mode={authMode} onMode={setAuthMode} onLogin={handleLogin} notice={notice} />;
    }
    return <Landing page={page} onMode={setAuthMode} />;
}
