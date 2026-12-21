// Impor skema secara eksplisit; seed demo hanya dijalankan jika diminta.
import { readFile } from 'node:fs/promises';
import mysql from 'mysql2/promise';

const { DB_HOST = '127.0.0.1', DB_PORT = '3306', DB_USER, DB_PASSWORD, DB_NAME } = process.env;

if (!DB_USER || !DB_NAME) throw new Error('Isi DB_USER dan DB_NAME sebelum mengimpor skema.');

const connection = await mysql.createConnection({
    host: DB_HOST, port: Number(DB_PORT), user: DB_USER, password: DB_PASSWORD,
    database: DB_NAME, charset: 'utf8mb4', multipleStatements: true,
});
try {
    const schema = await readFile(new URL('../../database/schema.sql', import.meta.url), 'utf8');
    await connection.query(schema);
    console.log('Skema BuktiRapi siap.');
    if (process.argv.includes('--demo')) {
        const seed = await readFile(new URL('../../database/seed.sql', import.meta.url), 'utf8');
        await connection.query(seed);
        console.log('Data demo telah dimuat.');
    }
} finally {
    await connection.end();
}
