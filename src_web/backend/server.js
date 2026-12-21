// Jalankan API dan frontend produksi dari origin yang sama.
import express from 'express';
import { fileURLToPath } from 'node:url';
import { api } from './routes/api.js';

const app = express();
app.disable('x-powered-by');
app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
});
app.use('/api', express.json({ limit: '16kb' }), api);

// Rute halaman memakai hash, sehingga browser cukup menerima index dari root.
if (process.env.NODE_ENV === 'production') {
    const frontendDirectory = fileURLToPath(new URL('../frontend/dist/', import.meta.url));
    app.use(express.static(frontendDirectory));
}

app.use((_req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Endpoint tidak ditemukan.' } });
});

app.use((error, _req, res, _next) => {
    if (res.headersSent) return _next(error);
    if (error.type === 'entity.parse.failed' || error.type === 'entity.too.large') {
        return res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'Payload JSON tidak valid atau terlalu besar.' } });
    }
    console.error('API gagal:', error.code ?? error.name);
    return res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Terjadi kesalahan pada server.' } });
});

const port = Number(process.env.PORT ?? 3001);
const host = process.env.HOST ?? '127.0.0.1';
app.listen(port, host, () => console.log(`BuktiRapi berjalan di http://${host}:${port}`));
