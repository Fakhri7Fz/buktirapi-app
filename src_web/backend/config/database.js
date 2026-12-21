// Satu pool MySQL dipakai bersama oleh model backend. Koneksi dibuka saat query pertama.
import mysql from 'mysql2/promise';

const {
    DB_HOST = '127.0.0.1',
    DB_PORT = '3306',
    DB_USER,
    DB_PASSWORD = '',
    DB_NAME,
} = process.env;

const port = Number(DB_PORT);
if (!DB_USER || !DB_NAME || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('Isi DB_USER dan DB_NAME serta gunakan DB_PORT yang valid.');
}

export const pool = mysql.createPool({
    host: DB_HOST,
    port,
    user: DB_USER,
    password: DB_PASSWORD,
    database: DB_NAME,
    charset: 'utf8mb4',
    // Pertahankan nilai DATE dan DATETIME sebagai teks untuk serialisasi API yang eksplisit.
    dateStrings: true,
    timezone: 'Z',
    connectionLimit: 5,
});
