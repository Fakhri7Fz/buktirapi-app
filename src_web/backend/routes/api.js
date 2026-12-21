// Fitur perkara memeriksa sesi dan akses ke perkara aktif.
import { Router } from 'express';
import { login, register, requireAdmin, requireAuth } from '../controllers/auth.js';
import { decideConsultation, decidePayment, downloadPaymentProof, showConsultations, showPayments } from '../controllers/admin.js';
import { createCase, listCases } from '../controllers/cases.js';
import { downloadEvidence, listEvidences, requireActiveCase, uploadEvidence } from '../controllers/evidences.js';
import { receiveEvidence } from '../config/uploads.js';
import { getOrganizer, saveEvidenceLabels } from '../controllers/organizer.js';
import { createTimelineEvent, getTimeline } from '../controllers/timelines.js';
import { downloadDossier } from '../controllers/summary.js';
import { addMember, createWorkspace, grantCase, removeMember, requireWorkspaceOwner, revokeCase, showWorkspace } from '../controllers/workspaces.js';
import { createLawyerShare, listLawyerShares, openSharedDossier, requireCaseOwner, revokeLawyerShare, saveReferral } from '../controllers/lawyer-shares.js';
import { receiveProof, requestConsultation, requireAssistOrder, requireVerifiedOrder, selectPackage, showCheckout, showPaymentQris, uploadProof } from '../controllers/dossier-orders.js';

export const api = Router();
// Pendaftaran publik tidak memberi hak admin; kedua jenis akun memakai login yang sama.
api.post('/auth/login', login);
api.post('/auth/register', register);

// Area admin selalu memeriksa JWT dan akun admin sebelum mengakses antrean.
const admin = Router();
admin.use(requireAuth, requireAdmin);
admin.get('/payments', showPayments);
admin.get('/payments/:caseId/proof', downloadPaymentProof);
admin.patch('/payments/:caseId', decidePayment);
admin.get('/consultations', showConsultations);
admin.patch('/consultations/:caseId', decideConsultation);
api.use('/admin', admin);

// Pemilik ruang kerja mengatur anggota dan akses per perkara.
api.get('/workspace', requireAuth, showWorkspace);
api.post('/workspace', requireAuth, createWorkspace);
api.post('/workspace/members', requireAuth, requireWorkspaceOwner, addMember);
api.delete('/workspace/members/:memberId', requireAuth, requireWorkspaceOwner, removeMember);
api.put('/workspace/members/:memberId/cases/:caseId', requireAuth, requireWorkspaceOwner, grantCase);
api.delete('/workspace/members/:memberId/cases/:caseId', requireAuth, requireWorkspaceOwner, revokeCase);
// Periksa akses perkara aktif sebelum membaca atau mengubah bukti dan kronologi.
api.get('/cases', requireAuth, listCases);
api.post('/cases', requireAuth, createCase);
api.get('/cases/:caseId/evidences', requireAuth, requireActiveCase, listEvidences);
api.post('/cases/:caseId/evidences', requireAuth, requireActiveCase, receiveEvidence, uploadEvidence);
api.get('/cases/:caseId/evidences/:evidenceId/download', requireAuth, requireActiveCase, downloadEvidence);
api.get('/cases/:caseId/organizer', requireAuth, requireActiveCase, getOrganizer);
api.patch('/cases/:caseId/evidences/:evidenceId/labels', requireAuth, requireActiveCase, saveEvidenceLabels);
api.get('/cases/:caseId/timeline', requireAuth, requireActiveCase, getTimeline);
api.post('/cases/:caseId/timeline', requireAuth, requireActiveCase, createTimelineEvent);
const activeCase = [requireAuth, requireActiveCase];
const caseOwner = [...activeCase, requireCaseOwner];

// Perkara tetap bisa disusun sebelum dibayar; hanya ekspor dan layanan advokat dikunci.
api.get('/cases/:caseId/checkout', activeCase, showCheckout);
api.put('/cases/:caseId/checkout', caseOwner, selectPackage);
api.get('/cases/:caseId/checkout/qris', caseOwner, showPaymentQris);
api.post('/cases/:caseId/checkout/proof', caseOwner, receiveProof, uploadProof);
api.post('/cases/:caseId/consultation', caseOwner, requireAssistOrder, requestConsultation);
api.get('/cases/:caseId/summary/pdf', activeCase, requireVerifiedOrder, downloadDossier);
api.get('/cases/:caseId/lawyer-shares', caseOwner, listLawyerShares);
api.post('/cases/:caseId/lawyer-shares', caseOwner, requireAssistOrder, createLawyerShare);
api.delete('/cases/:caseId/lawyer-shares/:shareId', caseOwner, revokeLawyerShare);
api.put('/cases/:caseId/lawyer-shares/:shareId/referral', caseOwner, requireAssistOrder, saveReferral);
// Penerima tautan memakai token berbagi, bukan JWT akun.
api.get('/lawyer-access/pdf', openSharedDossier);
