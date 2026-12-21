// Query dengan alias perkara c memakai satu aturan akses anggota untuk semua fitur.
export const memberAccess = `(
    EXISTS (SELECT 1 FROM case_members m WHERE m.case_id = c.id AND m.user_id = ?)
    OR EXISTS (
        SELECT 1 FROM workspace_case_members m JOIN users owner ON owner.id = m.owner_id
        WHERE m.case_id = c.id AND m.owner_id = c.owner_id AND m.user_id = ? AND owner.plan = 'firm_team'
    )
)`;
