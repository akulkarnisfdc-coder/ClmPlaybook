import React, { useState } from 'react';
import { suggestClauseImprovement } from '../services/geminiAddin';

export default function GeminiPanel() {
  const [clauseText, setClauseText] = useState('');
  const [context, setContext] = useState('');
  const [loading, setLoading] = useState(false);
  const [suggestion, setSuggestion] = useState('');
  const [explanation, setExplanation] = useState('');
  const [error, setError] = useState('');

  async function handleAnalyse() {
    if (!clauseText.trim()) {
      setError('Please paste or type the clause text you want to review.');
      return;
    }
    setError('');
    setSuggestion('');
    setExplanation('');
    setLoading(true);
    try {
      const result = await suggestClauseImprovement(clauseText, context || undefined);
      setSuggestion(result.suggestion);
      setExplanation(result.explanation);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gemini request failed. Check that GEMINI_API_KEY is set.');
    } finally {
      setLoading(false);
    }
  }

  function handleClearResults() {
    setSuggestion('');
    setExplanation('');
    setError('');
  }

  return (
    <div>
      <div className="card">
        <p className="card-title">AI Clause Review (Gemini)</p>
        <p style={{ fontSize: 11, color: '#605e5c', marginBottom: 10, lineHeight: 1.5 }}>
          Paste a clause or select text from your document, then ask Gemini
          to identify risks and suggest improved language.
        </p>

        <div className="field-group">
          <label className="field-label">Clause Text *</label>
          <textarea
            className="field-input"
            rows={6}
            placeholder="Paste the clause text here…"
            value={clauseText}
            onChange={e => setClauseText(e.target.value)}
            style={{ resize: 'vertical', fontFamily: 'inherit' }}
          />
        </div>

        <div className="field-group">
          <label className="field-label">Context (optional)</label>
          <input
            className="field-input"
            placeholder="e.g. NDA, high-value customer, regulated industry"
            value={context}
            onChange={e => setContext(e.target.value)}
          />
        </div>

        <button
          className="btn-primary"
          onClick={handleAnalyse}
          disabled={loading}
        >
          {loading ? 'Analysing with Gemini…' : 'Analyse Clause'}
        </button>
      </div>

      {error && (
        <div style={{
          padding: '8px 12px', borderRadius: 4, fontSize: 12, marginBottom: 10,
          background: '#fde7e9', border: '1px solid #f9a8a8', color: '#a4262c',
        }}>
          {error}
        </div>
      )}

      {loading && (
        <div style={{ textAlign: 'center', padding: 16 }}>
          <div className="spinner" />
          <p style={{ fontSize: 11, color: '#605e5c', marginTop: 4 }}>
            Gemini is reviewing the clause…
          </p>
        </div>
      )}

      {suggestion && (
        <div>
          <div className="card" style={{ borderLeft: '4px solid #107c10' }}>
            <p className="card-title" style={{ color: '#107c10' }}>Suggested Language</p>
            <p style={{ fontSize: 12, lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>
              {suggestion}
            </p>
          </div>

          <div className="card" style={{ borderLeft: '4px solid #0078d4' }}>
            <p className="card-title" style={{ color: '#0078d4' }}>Gemini Explanation</p>
            <p style={{ fontSize: 12, lineHeight: 1.6 }}>
              {explanation}
            </p>
          </div>

          <button className="btn-secondary" style={{ width: '100%' }} onClick={handleClearResults}>
            Clear Results
          </button>
        </div>
      )}

      {/* Usage tips */}
      {!suggestion && !loading && (
        <div style={{ marginTop: 12, padding: '10px 12px', background: '#f3f2f1', borderRadius: 4 }}>
          <p style={{ fontSize: 11, fontWeight: 600, color: '#323130', marginBottom: 4 }}>Tips</p>
          <ul style={{ fontSize: 11, color: '#605e5c', lineHeight: 1.6, paddingLeft: 16 }}>
            <li>Select text in Word, then paste it here for quick review</li>
            <li>Add context (e.g. "high-value customer") for tailored advice</li>
            <li>Use the suggestion as a starting point — always have legal counsel review</li>
            <li>Identified risks use the company standard playbook as reference</li>
          </ul>
        </div>
      )}
    </div>
  );
}
