import React, { useState, useEffect, useCallback } from 'react';
import { queryClauses, searchClauses } from '../services/sfApi';
import { insertClauseControl } from '../services/wordApi';

interface Clause {
  Id: string;
  Name: string;
  Clause_Text__c: string;
  Category__c: string;
  Severity__c: string;
  Keywords__c: string;
  Is_Fallback__c: boolean;
}

const CATEGORIES = ['', 'Liability', 'Termination', 'Confidentiality', 'Payment', 'Governing Law', 'Indemnification', 'Other'];
const SEVERITY_BADGE: Record<string, string> = {
  critical: 'badge-critical',
  major: 'badge-major',
  minor: 'badge-minor',
};

export default function ClauseLibrary() {
  const [clauses, setClauses] = useState<Clause[]>([]);
  const [category, setCategory] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [statusType, setStatusType] = useState<'ok' | 'err' | 'info'>('info');
  const [debounce, setDebounce] = useState<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => { loadClauses(); }, [category]);

  async function loadClauses() {
    setLoading(true);
    try {
      const data = await queryClauses(category || undefined);
      setClauses(data);
    } catch (e) {
      showStatus('Failed to load clauses: ' + (e instanceof Error ? e.message : String(e)), 'err');
    } finally {
      setLoading(false);
    }
  }

  const handleSearch = useCallback((term: string) => {
    setSearchTerm(term);
    if (debounce) clearTimeout(debounce);
    const t = setTimeout(async () => {
      if (term.trim().length < 2) { loadClauses(); return; }
      setLoading(true);
      try {
        const data = await searchClauses(term);
        setClauses(data);
      } catch (e) {
        showStatus('Search failed', 'err');
      } finally {
        setLoading(false);
      }
    }, 300);
    setDebounce(t);
  }, [category, debounce]);

  async function handleInsert(clause: Clause) {
    try {
      await insertClauseControl(clause.Id, clause.Name, clause.Clause_Text__c);
      showStatus(`Inserted: ${clause.Name}`, 'ok');
    } catch (e) {
      showStatus('Insert failed: ' + (e instanceof Error ? e.message : String(e)), 'err');
    }
  }

  function showStatus(msg: string, type: 'ok' | 'err' | 'info') {
    setStatus(msg);
    setStatusType(type);
    setTimeout(() => setStatus(''), 3000);
  }

  return (
    <div>
      {/* Filters */}
      <div className="card">
        <div className="field-group">
          <label className="field-label">Category</label>
          <select
            className="field-select"
            value={category}
            onChange={e => setCategory(e.target.value)}
          >
            {CATEGORIES.map(c => (
              <option key={c} value={c}>{c || 'All Categories'}</option>
            ))}
          </select>
        </div>
        <div className="field-group" style={{ marginBottom: 0 }}>
          <label className="field-label">Search</label>
          <input
            className="field-input"
            placeholder="Search by name or keyword…"
            value={searchTerm}
            onChange={e => handleSearch(e.target.value)}
          />
        </div>
      </div>

      {status && <p className={`status-${statusType}`} style={{ marginBottom: 8 }}>{status}</p>}

      {/* Clause list */}
      {loading ? (
        <div className="spinner" />
      ) : clauses.length === 0 ? (
        <p style={{ textAlign: 'center', color: '#605e5c', fontSize: 12, padding: 16 }}>
          No clauses found.
        </p>
      ) : (
        clauses.map(c => (
          <div key={c.Id} className="clause-item">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div style={{ flex: 1, marginRight: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                  <span className="clause-name">{c.Name}</span>
                  {c.Severity__c && (
                    <span className={`badge ${SEVERITY_BADGE[c.Severity__c] || ''}`}>
                      {c.Severity__c}
                    </span>
                  )}
                  {c.Is_Fallback__c && (
                    <span className="badge" style={{ background: '#e8e8e8', color: '#444' }}>
                      fallback
                    </span>
                  )}
                </div>
                <p className="clause-meta">{c.Category__c}</p>
                <p className="clause-preview">
                  {expanded === c.Id
                    ? c.Clause_Text__c
                    : (c.Clause_Text__c || '').substring(0, 100) +
                      (c.Clause_Text__c?.length > 100 ? '…' : '')}
                </p>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 60 }}>
                <button
                  className="btn-primary"
                  style={{ padding: '4px 8px', fontSize: 11 }}
                  onClick={() => handleInsert(c)}
                >
                  Insert
                </button>
                <button
                  className="btn-secondary"
                  style={{ fontSize: 10 }}
                  onClick={() => setExpanded(expanded === c.Id ? null : c.Id)}
                >
                  {expanded === c.Id ? 'Less' : 'More'}
                </button>
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
