// Mengelompokkan fitur yang mengikuti pilihan perkara yang sama.
import { getCheckout, getOrganizer } from '../services/api.js';
import useCaseData from '../services/useCaseData.js';
import Vault from '../pages/Vault.jsx';
import Organizer from '../pages/Organizer.jsx';
import Timeline from '../pages/Timeline.jsx';
import Summary from '../pages/Summary.jsx';
import Consultation from '../pages/Consultation.jsx';

// Bagikan data Organizer dan checkout agar panel dalam perkara membaca status yang sama.
export default function CaseWorkspace({ currentCase, token, onLogout }) {
    const organizer = useCaseData(getOrganizer, token, currentCase.id, onLogout);
    const checkout = useCaseData(getCheckout, token, currentCase.id, onLogout);
    return (
        <>
            <Vault currentCase={currentCase} token={token} onLogout={onLogout} onEvidenceAdded={organizer.refresh} />
            <Organizer caseId={currentCase.id} token={token} onLogout={onLogout} resource={organizer} />
            <Timeline caseId={currentCase.id} token={token} onLogout={onLogout} evidenceResource={organizer} />
            <Summary currentCase={currentCase} token={token} onLogout={onLogout} checkout={checkout} />
            {currentCase.accessRole === 'owner' && (
                <Consultation caseId={currentCase.id} token={token} onLogout={onLogout} checkout={checkout} />
            )}
        </>
    );
}
