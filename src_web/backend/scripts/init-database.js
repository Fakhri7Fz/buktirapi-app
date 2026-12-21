// Impor skema secara eksplisit; seed demo hanya dijalankan jika diminta.
import { readFile } from 'node:fs/promises';
import mysql from 'mysql2/promise';
import { databaseOptions } from '../config/database.js';

const connection = await mysql.createConnection({
    ...databaseOptions,
    multipleStatements: true,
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
