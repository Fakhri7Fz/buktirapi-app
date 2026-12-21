// Nama fisik dibuat server dan direktori ini hanya digunakan oleh endpoint Vault.
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';

export const uploadsDirectory = process.env.BUKTIRAPI_UPLOADS_DIR
    ? resolve(process.env.BUKTIRAPI_UPLOADS_DIR)
    : fileURLToPath(new URL('../uploads/', import.meta.url));
export const maxFileSize = 25 * 1024 * 1024;

const receiveFile = multer({
    storage: multer.diskStorage({
        destination(_req, _file, done) {
            try {
                mkdirSync(uploadsDirectory, { recursive: true });
            } catch (error) {
                return done(error);
            }
            return done(null, uploadsDirectory);
        },
        filename(_req, _file, done) {
            done(null, randomUUID());
        },
    }),
    limits: { fileSize: maxFileSize + 1, fields: 4, fieldSize: 8192, fieldArrayIndexLimit: 0 },
}).single('file');

// Tangani kesalahan multipart sebelum controller memeriksa isi file.
export function receiveEvidence(req, res, next) {
    if (!req.is('multipart/form-data')) {
        return res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'Gunakan formulir multipart untuk unggahan.' } });
    }

    return receiveFile(req, res, (error) => {
        if (!error) return next();
        if (error.code === 'LIMIT_FILE_SIZE') {
            return res.status(413).json({ error: { code: 'FILE_TOO_LARGE', message: 'Ukuran berkas maksimal 25 MiB.' } });
        }
        if (error.code && !(error instanceof multer.MulterError)) return next(error);
        return res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'Formulir unggahan tidak valid.' } });
    });
}
