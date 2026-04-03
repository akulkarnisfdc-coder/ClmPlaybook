import React, { useState, useEffect } from 'react';
import Login from './components/Login';
import ObjectBrowser from './components/ObjectBrowser';
import ClauseLibrary from './components/ClauseLibrary';
import UploadTemplate from './components/UploadTemplate';
import GeminiPanel from './components/GeminiPanel';
import { getAccessToken } from './services/sfAuth';

type Tab = 'fields' | 'clauses' | 'upload' | 'ai';

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>('fields');

  // Check if already authenticated on mount
  useEffect(() => {
    const token = getAccessToken();
    if (token) setIsLoggedIn(true);
  }, []);

  if (!isLoggedIn) {
    return <Login onLogin={() => setIsLoggedIn(true)} />;
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: 'fields',  label: 'Fields' },
    { id: 'clauses', label: 'Clauses' },
    { id: 'upload',  label: 'Upload' },
    { id: 'ai',      label: 'AI' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
      {/* Header */}
      <div style={{
        background: '#0078d4', color: '#fff', padding: '8px 12px',
        fontSize: '14px', fontWeight: 700, display: 'flex',
        justifyContent: 'space-between', alignItems: 'center'
      }}>
        <span>CLM Playbook</span>
        <button
          onClick={() => { sessionStorage.clear(); setIsLoggedIn(false); }}
          style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer', fontSize: '11px' }}
        >
          Sign out
        </button>
      </div>

      {/* Tab bar */}
      <nav className="tab-bar">
        {tabs.map(t => (
          <button
            key={t.id}
            className={`tab-btn${activeTab === t.id ? ' active' : ''}`}
            onClick={() => setActiveTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {/* Tab content */}
      <div className="tab-panel">
        {activeTab === 'fields'  && <ObjectBrowser />}
        {activeTab === 'clauses' && <ClauseLibrary />}
        {activeTab === 'upload'  && <UploadTemplate />}
        {activeTab === 'ai'      && <GeminiPanel />}
      </div>
    </div>
  );
}
