// Gunakan parameter SQL untuk mencari akun berdasarkan email.
import { pool } from '../config/database.js';

export async function findUserByEmail(email) {
    const [[user]] = await pool.execute(
        `SELECT u.id, u.name, u.email, u.password_hash AS passwordHash, a.user_id IS NOT NULL AS isAdmin
         FROM users u LEFT JOIN admin_accounts a ON a.user_id = u.id WHERE u.email = ?`,
        [email],
    );
    return user;
}

// Status admin berasal dari relasi database, bukan dari data sesi browser.
export async function isAdminAccount(userId) {
    const [[account]] = await pool.execute('SELECT user_id FROM admin_accounts WHERE user_id = ?', [userId]);
    return Boolean(account);
}

export async function insertAdmin(name, email, passwordHash) {
    // Buat akun khusus; jangan naikkan hak email yang kebetulan sudah terdaftar.
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        const [result] = await connection.execute(
            'INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)', [name, email, passwordHash],
        );
        await connection.execute('INSERT INTO admin_accounts (user_id) VALUES (?)', [result.insertId]);
        await connection.commit();
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

export async function insertUser(name, email, passwordHash, phone) {
    // Simpan akun dan persetujuan dalam satu transaksi.
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        const [result] = await connection.execute(
            'INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)',
            [name, email, passwordHash],
        );
        await connection.execute('INSERT INTO user_registration (user_id, phone) VALUES (?, ?)', [result.insertId, phone]);
        await connection.commit();
        return { id: result.insertId, name, email };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}
