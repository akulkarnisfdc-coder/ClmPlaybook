import React, { useState } from 'react';
import { startLogin } from '../services/sfAuth';

interface Props {
  onLogin: () => void;
}

export default function Login({ onLogin }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleLogin() {
    setError('');
    setLoading(true);
    try {
      await startLogin();
      onLogin();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ padding: '24px 16px', textAlign: 'center' }}>
      {/* Logo / branding */}
      <div style={{ marginBottom: 20 }}>
        <div style={{
          width: 56, height: 56, borderRadius: 12,
          background: 'linear-gradient(135deg, #0078d4, #005a9e)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          margin: '0 auto 12px',
        }}>
          <span style={{ fontSize: 28 }}>📄</span>
        </div>
        <h2 style={{ fontSize: 18, fontWeight: 700, color: '#201f1e', marginBottom: 6 }}>
          CLM Playbook
        </h2>
        <p style={{ fontSize: 12, color: '#605e5c', lineHeight: 1.5 }}>
          Sign in to your Salesforce org to start managing contract templates,
          clause libraries, and AI-powered document review.
        </p>
      </div>

      {error && (
        <div style={{
          background: '#fde7e9', border: '1px solid #f9a8a8',
          borderRadius: 4, padding: '8px 12px', marginBottom: 16,
          fontSize: 12, color: '#a4262c', textAlign: 'left',
        }}>
          {error}
        </div>
      )}

      <button
        className="btn-primary"
        onClick={handleLogin}
        disabled={loading}
        style={{ marginBottom: 12 }}
      >
        {loading ? 'Opening Salesforce login…' : 'Sign in with Salesforce'}
      </button>

      <p style={{ fontSize: 11, color: '#a19f9d' }}>
        Uses OAuth 2.0 PKCE — no password is stored in this add-in.
      </p>

      <div style={{ marginTop: 20, padding: '10px 12px', background: '#f3f2f1', borderRadius: 4 }}>
        <p style={{ fontSize: 11, color: '#605e5c', marginBottom: 4, fontWeight: 600 }}>
          First time setup?
        </p>
        <p style={{ fontSize: 11, color: '#605e5c', lineHeight: 1.5 }}>
          Ask your Salesforce admin to create a Connected App with callback URL:
          <br />
          <code style={{ fontFamily: 'monospace', fontSize: 10 }}>
            https://localhost:3002/callback.html
          </code>
        </p>
      </div>
    </div>
  );
}
