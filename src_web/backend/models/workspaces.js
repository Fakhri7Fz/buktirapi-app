// Ruang kerja dikelola pemiliknya. Hak anggota ditentukan per perkara milik pemilik.
import { pool } from '../config/database.js';

// Pisahkan ruang kerja yang dikelola dari ruang kerja tempat pengguna menjadi anggota.
export async function getWorkspace(userId) {
    const [[account]] = await pool.execute(
        `SELECT u.plan, w.name FROM users u LEFT JOIN workspaces w ON w.owner_id = u.id WHERE u.id = ?`, [userId],
    );
    if (!account) return null;
    const [joined] = await pool.execute(
        `SELECT w.owner_id AS ownerId, w.name, u.name AS ownerName
         FROM workspace_members m JOIN workspaces w ON w.owner_id = m.owner_id
         JOIN users u ON u.id = w.owner_id
         WHERE m.user_id = ? AND u.plan = 'firm_team' ORDER BY w.name`, [userId],
    );
    const owned = account.name && account.plan === 'firm_team' ? { name: account.name, members: [] } : null;
    if (owned) {
        const [members] = await pool.execute(
            `SELECT u.id, u.name, u.email FROM workspace_members m
             JOIN users u ON u.id = m.user_id WHERE m.owner_id = ? ORDER BY u.name, u.id`, [userId],
        );
        const [access] = await pool.execute(
            'SELECT user_id AS userId, case_id AS caseId FROM workspace_case_members WHERE owner_id = ?', [userId],
        );
        const byId = new Map(members.map((member) => [member.id, { ...member, caseIds: [] }]));
        for (const grant of access) byId.get(grant.userId)?.caseIds.push(grant.caseId);
        owned.members = [...byId.values()];
    }
    return { canManage: account.plan === 'firm_team', owned, joined };
}

export async function createWorkspace(ownerId, name) {
    const [result] = await pool.execute(
        "INSERT INTO workspaces (owner_id, name) SELECT id, ? FROM users WHERE id = ? AND plan = 'firm_team'",
        [name, ownerId],
    );
    return Boolean(result.affectedRows);
}

export async function canManageWorkspace(ownerId) {
    const [[owner]] = await pool.execute(
        `SELECT w.owner_id FROM workspaces w JOIN users u ON u.id = w.owner_id
         WHERE w.owner_id = ? AND u.plan = 'firm_team'`, [ownerId],
    );
    return Boolean(owner);
}

export async function addMember(ownerId, email) {
    const [result] = await pool.execute(
        `INSERT INTO workspace_members (owner_id, user_id)
         SELECT ?, id FROM users WHERE email = ? AND id <> ?`, [ownerId, email, ownerId],
    );
    return Boolean(result.affectedRows);
}

export async function removeMember(ownerId, userId) {
    const [result] = await pool.execute('DELETE FROM workspace_members WHERE owner_id = ? AND user_id = ?', [ownerId, userId]);
    return Boolean(result.affectedRows);
}

// Tautkan anggota ke perkara tanpa memindahkan kepemilikan perkara.
export async function grantCase(ownerId, userId, caseId) {
    const [result] = await pool.execute(
        `INSERT INTO workspace_case_members (case_id, owner_id, user_id)
         SELECT c.id, c.owner_id, m.user_id FROM cases c
         JOIN workspace_members m ON m.owner_id = c.owner_id AND m.user_id = ?
         WHERE c.id = ? AND c.owner_id = ? AND c.status = 'active'`, [userId, caseId, ownerId],
    );
    return Boolean(result.affectedRows);
}

export async function revokeCase(ownerId, userId, caseId) {
    const [result] = await pool.execute(
        'DELETE FROM workspace_case_members WHERE owner_id = ? AND user_id = ? AND case_id = ?', [ownerId, userId, caseId],
    );
    return Boolean(result.affectedRows);
}
