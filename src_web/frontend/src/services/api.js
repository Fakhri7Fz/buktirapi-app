// Server tetap menjadi sumber data sesi dan perkara.
async function request(path, { token, body, signal, download = false, method = body ? 'POST' : 'GET' } = {}) {
    const multipart = body instanceof FormData;
    const headers = { Accept: download ? '*/*' : 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    // Browser membuat Content-Type beserta boundary untuk FormData.
    if (body && !multipart) headers['Content-Type'] = 'application/json';
    const response = await fetch(`/api${path}`, {
        method,
        headers,
        body: multipart ? body : body && JSON.stringify(body),
        signal,
    }).catch((error) => {
        if (error.name === 'AbortError') throw error;
        throw new Error('Koneksi ke layanan gagal. Coba lagi.');
    });
    if (response.ok && download) return response.blob();
    const result = await response.json().catch(() => null);
    if (!response.ok || !result) {
        const error = new Error(result?.error?.message || 'Layanan tidak tersedia. Coba lagi.');
        error.status = response.status;
        throw error;
    }
    return result;
}

export const login = (credentials) => request('/auth/login', { body: credentials });
export const register = (fields) => request('/auth/register', { body: fields });
export const listCases = (token, signal) => request('/cases', { token, signal });
export const createCase = (token, fields) => request('/cases', { token, body: fields });

export const listEvidences = (token, caseId, signal) => request(`/cases/${caseId}/evidences`, { token, signal });
export const uploadEvidence = (token, caseId, form) => request(`/cases/${caseId}/evidences`, { token, body: form });
export const downloadEvidence = (token, caseId, evidenceId) =>
    request(`/cases/${caseId}/evidences/${evidenceId}/download`, { token, download: true });

export const getOrganizer = (token, caseId, signal) => request(`/cases/${caseId}/organizer`, { token, signal });
export const saveEvidenceLabels = (token, caseId, evidenceId, body) =>
    request(`/cases/${caseId}/evidences/${evidenceId}/labels`, { token, body, method: 'PATCH' });

export const getTimeline = (token, caseId, signal) => request(`/cases/${caseId}/timeline`, { token, signal });
export const createTimelineEvent = (token, caseId, body) => request(`/cases/${caseId}/timeline`, { token, body });

export const downloadDossier = (token, caseId) => request(`/cases/${caseId}/summary/pdf`, { token, download: true });
export const getCheckout = (token, caseId, signal) => request(`/cases/${caseId}/checkout`, { token, signal });
export const chooseDossierPackage = (token, caseId, packageCode) =>
    request(`/cases/${caseId}/checkout`, { token, method: 'PUT', body: { packageCode } });
export const getPaymentQris = (token, caseId, signal) =>
    request(`/cases/${caseId}/checkout/qris`, { token, signal, download: true });
export const uploadPaymentProof = (token, caseId, body) =>
    request(`/cases/${caseId}/checkout/proof`, { token, body });
export const submitConsultation = (token, caseId, body) =>
    request(`/cases/${caseId}/consultation`, { token, body });

export const listAdminPayments = (token, signal) => request('/admin/payments', { token, signal });
export const listAdminConsultations = (token, signal) => request('/admin/consultations', { token, signal });
export const downloadAdminProof = (token, caseId, submittedAt) =>
    request(`/admin/payments/${caseId}/proof?${new URLSearchParams({ submittedAt })}`, { token, download: true });
export const decideAdminPayment = (token, caseId, body) =>
    request(`/admin/payments/${caseId}`, { token, method: 'PATCH', body });
export const decideAdminConsultation = (token, caseId, body) =>
    request(`/admin/consultations/${caseId}`, { token, method: 'PATCH', body });

export const getWorkspace = (token, _userId, signal) => request('/workspace', { token, signal });
export const createWorkspace = (token, name) => request('/workspace', { token, body: { name } });
export const addWorkspaceMember = (token, email) => request('/workspace/members', { token, body: { email } });
export const removeWorkspaceMember = (token, memberId) =>
    request(`/workspace/members/${memberId}`, { token, method: 'DELETE' });
export const setWorkspaceCaseAccess = (token, memberId, caseId, enabled) =>
    request(`/workspace/members/${memberId}/cases/${caseId}`, { token, method: enabled ? 'PUT' : 'DELETE' });

export const listLawyerShares = (token, caseId, signal) => request(`/cases/${caseId}/lawyer-shares`, { token, signal });
export const createLawyerShare = (token, caseId, body) => request(`/cases/${caseId}/lawyer-shares`, { token, body });
export const revokeLawyerShare = (token, caseId, shareId) =>
    request(`/cases/${caseId}/lawyer-shares/${shareId}`, { token, method: 'DELETE' });
export const recordReferralFee = (token, caseId, shareId, amountIdr) =>
    request(`/cases/${caseId}/lawyer-shares/${shareId}/referral`, { token, method: 'PUT', body: { amountIdr } });
export const openSharedDossier = (token, signal) => request('/lawyer-access/pdf', { token, signal, download: true });
