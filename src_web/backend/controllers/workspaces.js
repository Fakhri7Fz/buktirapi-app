// Pengelolaan ruang kerja hanya tersedia untuk pemilik Firm/Team.
import * as workspaces from '../models/workspaces.js';
import { parseId } from './validation.js';

const invalid = { error: { code: 'INVALID_INPUT', message: 'Periksa nama, email, atau pilihan anggota dan perkara.' } };
const forbidden = { error: { code: 'WORKSPACE_FORBIDDEN', message: 'Pengelolaan ruang kerja memerlukan akun pemilik Firm/Team.' } };

export async function showWorkspace(req, res) {
    const data = await workspaces.getWorkspace(req.userId);
    if (!data) return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Silakan masuk kembali.' } });
    return res.json({ data });
}

export async function createWorkspace(req, res) {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (!name || name.length > 120) return res.status(400).json(invalid);
    try {
        if (!await workspaces.createWorkspace(req.userId, name)) return res.status(403).json(forbidden);
        return res.status(201).json({ data: { name } });
    } catch (error) {
        if (error.code !== 'ER_DUP_ENTRY') throw error;
        return res.status(409).json({ error: { code: 'WORKSPACE_EXISTS', message: 'Akun ini sudah memiliki ruang kerja.' } });
    }
}

// Periksa hak pengelolaan lama sebelum perubahan anggota atau perkara.
export async function requireWorkspaceOwner(req, res, next) {
    if (!await workspaces.canManageWorkspace(req.userId)) return res.status(403).json(forbidden);
    return next();
}

export async function addMember(req, res) {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json(invalid);
    try {
        if (!await workspaces.addMember(req.userId, email)) {
            return res.status(404).json({ error: { code: 'MEMBER_NOT_FOUND', message: 'Pilih email akun BuktiRapi selain akun pemilik.' } });
        }
        return res.status(201).json({ data: { email } });
    } catch (error) {
        if (error.code !== 'ER_DUP_ENTRY') throw error;
        return res.status(409).json({ error: { code: 'MEMBER_EXISTS', message: 'Akun sudah menjadi anggota ruang kerja.' } });
    }
}

export async function removeMember(req, res) {
    const memberId = parseId(req.params.memberId);
    if (!memberId) return res.status(400).json(invalid);
    if (!await workspaces.removeMember(req.userId, memberId)) {
        return res.status(404).json({ error: { code: 'MEMBER_NOT_FOUND', message: 'Anggota tidak ditemukan.' } });
    }
    return res.json({ data: { memberId } });
}

// Berikan akses hanya untuk perkara aktif yang dimiliki pengelola ruang kerja.
export async function grantCase(req, res) {
    const memberId = parseId(req.params.memberId);
    const caseId = parseId(req.params.caseId);
    if (!memberId || !caseId) return res.status(400).json(invalid);
    try {
        if (!await workspaces.grantCase(req.userId, memberId, caseId)) {
            return res.status(404).json({ error: { code: 'ASSIGNMENT_NOT_FOUND', message: 'Anggota atau perkara aktif milik ruang kerja tidak ditemukan.' } });
        }
        return res.status(201).json({ data: { memberId, caseId } });
    } catch (error) {
        if (error.code !== 'ER_DUP_ENTRY') throw error;
        // Permintaan yang diulang menghasilkan penugasan yang sama.
        return res.json({ data: { memberId, caseId } });
    }
}

export async function revokeCase(req, res) {
    const memberId = parseId(req.params.memberId);
    const caseId = parseId(req.params.caseId);
    if (!memberId || !caseId) return res.status(400).json(invalid);
    if (!await workspaces.revokeCase(req.userId, memberId, caseId)) {
        return res.status(404).json({ error: { code: 'ASSIGNMENT_NOT_FOUND', message: 'Penugasan tidak ditemukan.' } });
    }
    return res.json({ data: { memberId, caseId } });
}
