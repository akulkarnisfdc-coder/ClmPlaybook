import React, { useState } from 'react';
import { getDocumentAsBase64, getTrackedChanges, acceptAllTrackedChanges } from '../services/wordApi';
import { uploadTemplate } from '../services/sfApi';

const AGREEMENT_TYPES = [
  { value: 'NDA_Agreement',        label: 'NDA Agreement' },
  { value: 'MSA_Agreement',        label: 'MSA Agreement' },
  { value: 'SOW_Agreement',        label: 'SOW Agreement' },
  { value: 'SLA_Agreement',        label: 'SLA Agreement' },
  { value: 'DPA_Agreement',        label: 'DPA Agreement' },
  { value: 'FCA_Agreement',        label: 'FCA Agreement' },
  { value: 'LOI_Agreement',        label: 'Letter of Intent' },
  { value: 'Customer_Agreement',   label: 'Customer Agreement' },
  { value: 'Vendor_Agreement',     label: 'Vendor Agreement' },
  { value: 'Employment_Agreement', label: 'Employment Agreement' },
];

export default function UploadTemplate() {
  const [templateName, setTemplateName] = useState('');
  const [agreementType, setAgreementType] = useState('');
  const [acceptChanges, setAcceptChanges] = useState(false);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [statusType, setStatusType] = useState<'ok' | 'err' | 'info'>('info');
  const [trackedCount, setTrackedCount] = useState<number | null>(null);

  async function handleCheckTrackedChanges() {
    try {
      const changes = await getTrackedChanges();
      setTrackedCount(changes.length);
      if (changes.length > 0) {
        showStatus(`Found ${changes.length} tracked change(s). Review before uploading.`, 'info');
      } else {
        showStatus('No tracked changes found.', 'ok');
      }
    } catch (e) {
      showStatus('Could not read tracked changes: ' + (e instanceof Error ? e.message : String(e)), 'err');
    }
  }

  async function handleUpload() {
    if (!templateName.trim()) {
      showStatus('Please enter a template name.', 'err');
      return;
    }
    if (!agreementType) {
      showStatus('Please select an agreement type.', 'err');
      return;
    }

    setLoading(true);
    try {
      if (acceptChanges) {
        await acceptAllTrackedChanges();
        showStatus('Accepted all tracked changes. Exporting document…', 'info');
      }

      const base64 = await getDocumentAsBase64();
      const result = await uploadTemplate(templateName.trim(), base64);

      showStatus(`Template uploaded successfully! ContentVersion: ${result.id}`, 'ok');
      setTemplateName('');
      setAgreementType('');
      setTrackedCount(null);
    } catch (e) {
      showStatus('Upload failed: ' + (e instanceof Error ? e.message : String(e)), 'err');
    } finally {
      setLoading(false);
    }
  }

  function showStatus(msg: string, type: 'ok' | 'err' | 'info') {
    setStatus(msg);
    setStatusType(type);
  }

  return (
    <div>
      <div className="card">
        <p className="card-title">Upload Template to Salesforce</p>
        <p style={{ fontSize: 11, color: '#605e5c', marginBottom: 10, lineHeight: 1.5 }}>
          Exports the current Word document as a .docx file and saves it as
          a ContentVersion linked to a DocumentTemplate__c record.
        </p>

        <div className="field-group">
          <label className="field-label">Template Name *</label>
          <input
            className="field-input"
            placeholder="e.g. Standard NDA v2.1"
            value={templateName}
            onChange={e => setTemplateName(e.target.value)}
          />
        </div>

        <div className="field-group">
          <label className="field-label">Agreement Type *</label>
          <select
            className="field-select"
            value={agreementType}
            onChange={e => setAgreementType(e.target.value)}
          >
            <option value="">Select type…</option>
            {AGREEMENT_TYPES.map(t => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
        </div>

        {/* Tracked changes section */}
        <div style={{
          background: '#fff4ce', border: '1px solid #ffe0a0',
          borderRadius: 4, padding: '8px 10px', marginBottom: 10,
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <p style={{ fontSize: 11, color: '#7a4f00', fontWeight: 600 }}>
              Tracked Changes
              {trackedCount !== null && ` (${trackedCount} found)`}
            </p>
            <button className="btn-secondary" style={{ fontSize: 10 }} onClick={handleCheckTrackedChanges}>
              Check
            </button>
          </div>
          {trackedCount !== null && trackedCount > 0 && (
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6, fontSize: 11 }}>
              <input
                type="checkbox"
                checked={acceptChanges}
                onChange={e => setAcceptChanges(e.target.checked)}
              />
              Accept all tracked changes before upload
            </label>
          )}
        </div>

        <button
          className="btn-primary"
          onClick={handleUpload}
          disabled={loading}
        >
          {loading ? 'Uploading…' : 'Upload Template'}
        </button>
      </div>

      {status && (
        <div style={{
          padding: '8px 12px', borderRadius: 4, fontSize: 12,
          background: statusType === 'ok' ? '#dff6dd' : statusType === 'err' ? '#fde7e9' : '#e8f4fd',
          color: statusType === 'ok' ? '#107c10' : statusType === 'err' ? '#a4262c' : '#005a9e',
          border: `1px solid ${statusType === 'ok' ? '#a7e3a5' : statusType === 'err' ? '#f9a8a8' : '#b3d6f5'}`,
        }}>
          {status}
        </div>
      )}
    </div>
  );
}
