/**
 * Salesforce OAuth 2.0 PKCE Authentication Service
 *
 * Flow:
 *  1. Generate code_verifier + code_challenge (SHA-256)
 *  2. Open popup to Salesforce /services/oauth2/authorize
 *  3. Receive auth code via postMessage from callback page
 *  4. Exchange code for tokens via backend POST /api/sf/token
 *  5. Store tokens in sessionStorage (clears when task pane closes)
 */

const BACKEND_URL = 'http://localhost:3001';
const SF_LOGIN_URL = 'https://login.salesforce.com';
const REDIRECT_URI = 'https://localhost:3002/callback.html';
// SF_CLIENT_ID is read from a meta tag injected by webpack (see webpack.config.js),
// or falls back to the env variable exposed via window.__CLM_SF_CLIENT_ID.
const SF_CLIENT_ID =
  (window as any).__CLM_SF_CLIENT_ID ||
  process.env.SF_CLIENT_ID ||
  '';

const STORAGE_KEYS = {
  accessToken:  'clm_sf_access_token',
  refreshToken: 'clm_sf_refresh_token',
  instanceUrl:  'clm_sf_instance_url',
  codeVerifier: 'clm_sf_code_verifier',
};

// ─── PKCE helpers ────────────────────────────────────────────────────────────

function base64UrlEncode(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let str = '';
  bytes.forEach(b => { str += String.fromCharCode(b); });
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function generateCodeVerifier(): string {
  const array = new Uint8Array(96);
  crypto.getRandomValues(array);
  return base64UrlEncode(array.buffer);
}

export async function generateCodeChallenge(verifier: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(verifier);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return base64UrlEncode(hash);
}

// ─── Login flow ──────────────────────────────────────────────────────────────

export async function startLogin(): Promise<void> {
  const verifier = generateCodeVerifier();
  const challenge = await generateCodeChallenge(verifier);

  // Persist verifier for the callback
  sessionStorage.setItem(STORAGE_KEYS.codeVerifier, verifier);

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: SF_CLIENT_ID,
    redirect_uri: REDIRECT_URI,
    code_challenge: challenge,
    code_challenge_method: 'S256',
    scope: 'api refresh_token offline_access',
  });

  const authUrl = `${SF_LOGIN_URL}/services/oauth2/authorize?${params.toString()}`;

  // Open popup — Office.js task panes allow window.open
  const popup = window.open(authUrl, 'sf_login', 'width=600,height=700,left=100,top=100');

  return new Promise((resolve, reject) => {
    const handleMessage = async (event: MessageEvent) => {
      if (event.origin !== 'https://localhost:3002') return;
      if (!event.data || !event.data.code) return;

      window.removeEventListener('message', handleMessage);
      popup?.close();

      try {
        await exchangeCode(event.data.code);
        resolve();
      } catch (e) {
        reject(e);
      }
    };

    window.addEventListener('message', handleMessage);

    // Detect popup closure without login
    const timer = setInterval(() => {
      if (popup && popup.closed) {
        clearInterval(timer);
        window.removeEventListener('message', handleMessage);
        reject(new Error('Login popup was closed before completing sign-in.'));
      }
    }, 500);
  });
}

async function exchangeCode(code: string): Promise<void> {
  const verifier = sessionStorage.getItem(STORAGE_KEYS.codeVerifier);
  if (!verifier) throw new Error('No code_verifier found in session storage.');

  const response = await fetch(`${BACKEND_URL}/api/sf/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, code_verifier: verifier, redirect_uri: REDIRECT_URI }),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || 'Token exchange failed');
  }

  sessionStorage.setItem(STORAGE_KEYS.accessToken,  data.access_token);
  sessionStorage.setItem(STORAGE_KEYS.refreshToken, data.refresh_token);
  sessionStorage.setItem(STORAGE_KEYS.instanceUrl,  data.instance_url);
  sessionStorage.removeItem(STORAGE_KEYS.codeVerifier);
}

// ─── Token accessors ─────────────────────────────────────────────────────────

export function getAccessToken(): string | null {
  return sessionStorage.getItem(STORAGE_KEYS.accessToken);
}

export function getInstanceUrl(): string | null {
  return sessionStorage.getItem(STORAGE_KEYS.instanceUrl);
}

export async function refreshToken(): Promise<void> {
  const rt = sessionStorage.getItem(STORAGE_KEYS.refreshToken);
  if (!rt) throw new Error('No refresh token — please sign in again.');

  const response = await fetch(`${BACKEND_URL}/api/sf/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: rt }),
  });

  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Token refresh failed');

  sessionStorage.setItem(STORAGE_KEYS.accessToken, data.access_token);
}

export function logout(): void {
  Object.values(STORAGE_KEYS).forEach(k => sessionStorage.removeItem(k));
}
