import React, { useState, useEffect } from 'react';
import { listSObjects, describeSObject } from '../services/sfApi';
import { insertFieldControl } from '../services/wordApi';

interface SObj { name: string; label: string; }
interface SField { name: string; label: string; type: string; }

export default function ObjectBrowser() {
  const [objects, setObjects] = useState<SObj[]>([]);
  const [filtered, setFiltered] = useState<SObj[]>([]);
  const [selectedObj, setSelectedObj] = useState('');
  const [fields, setFields] = useState<SField[]>([]);
  const [filteredFields, setFilteredFields] = useState<SField[]>([]);
  const [objSearch, setObjSearch] = useState('');
  const [fieldSearch, setFieldSearch] = useState('');
  const [loadingObjs, setLoadingObjs] = useState(true);
  const [loadingFields, setLoadingFields] = useState(false);
  const [status, setStatus] = useState('');
  const [statusType, setStatusType] = useState<'ok' | 'err' | 'info'>('info');

  useEffect(() => {
    loadObjects();
  }, []);

  async function loadObjects() {
    setLoadingObjs(true);
    try {
      const list = await listSObjects();
      // Show commonly-used CLM objects first
      const priority = ['CLM_Agreement__c', 'Account', 'Opportunity', 'Contact', 'Contract'];
      const sorted = [
        ...priority.map(n => list.find(o => o.name === n)).filter(Boolean) as SObj[],
        ...list.filter(o => !priority.includes(o.name)),
      ];
      setObjects(sorted);
      setFiltered(sorted);
    } catch (e) {
      showStatus('Failed to load objects: ' + (e instanceof Error ? e.message : String(e)), 'err');
    } finally {
      setLoadingObjs(false);
    }
  }

  function handleObjSearch(e: React.ChangeEvent<HTMLInputElement>) {
    const q = e.target.value.toLowerCase();
    setObjSearch(q);
    setFiltered(objects.filter(o =>
      o.label.toLowerCase().includes(q) || o.name.toLowerCase().includes(q)
    ));
  }

  async function handleSelectObj(name: string) {
    setSelectedObj(name);
    setFields([]);
    setFilteredFields([]);
    setFieldSearch('');
    setLoadingFields(true);
    try {
      const desc = await describeSObject(name);
      // Filter to createable / updateable fields only (exclude system fields)
      const useful = desc.fields.filter(f =>
        f.createable || f.updateable
      );
      setFields(useful);
      setFilteredFields(useful);
    } catch (e) {
      showStatus('Failed to describe object: ' + (e instanceof Error ? e.message : String(e)), 'err');
    } finally {
      setLoadingFields(false);
    }
  }

  function handleFieldSearch(e: React.ChangeEvent<HTMLInputElement>) {
    const q = e.target.value.toLowerCase();
    setFieldSearch(q);
    setFilteredFields(fields.filter(f =>
      f.label.toLowerCase().includes(q) || f.name.toLowerCase().includes(q)
    ));
  }

  async function handleInsertField(field: SField) {
    try {
      const tag = `${selectedObj}.${field.name}`;
      await insertFieldControl(tag, field.label);
      showStatus(`Inserted: ${field.label}`, 'ok');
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
      <div className="card">
        <p className="card-title">1. Select a Salesforce Object</p>
        <input
          className="field-input"
          placeholder="Search objects…"
          value={objSearch}
          onChange={handleObjSearch}
          style={{ marginBottom: 6 }}
        />
        {loadingObjs ? (
          <div className="spinner" />
        ) : (
          <ul className="obj-list">
            {filtered.slice(0, 80).map(o => (
              <li
                key={o.name}
                className={selectedObj === o.name ? 'selected' : ''}
                onClick={() => handleSelectObj(o.name)}
              >
                <strong>{o.label}</strong>
                <span style={{ color: '#605e5c', marginLeft: 6, fontSize: 11 }}>{o.name}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {selectedObj && (
        <div className="card">
          <p className="card-title">2. Insert a Field</p>
          <p style={{ fontSize: 11, color: '#605e5c', marginBottom: 6 }}>
            Place cursor in document, then click a field to insert a placeholder.
          </p>
          <input
            className="field-input"
            placeholder="Search fields…"
            value={fieldSearch}
            onChange={handleFieldSearch}
            style={{ marginBottom: 6 }}
          />
          {loadingFields ? (
            <div className="spinner" />
          ) : (
            <ul className="obj-list" style={{ maxHeight: 220 }}>
              {filteredFields.map(f => (
                <li key={f.name} onClick={() => handleInsertField(f)}>
                  <strong>{f.label}</strong>
                  <span style={{ color: '#605e5c', marginLeft: 6, fontSize: 10 }}>
                    {f.name} · {f.type}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {status && (
        <p className={`status-${statusType}`} style={{ marginTop: 6 }}>
          {status}
        </p>
      )}
    </div>
  );
}
