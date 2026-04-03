/**
 * Salesforce REST API proxy for the Word Add-in.
 *
 * The add-in cannot call Salesforce directly from the browser because:
 *  1. Salesforce CORS policy only allows trusted registered origins.
 *  2. PKCE token exchange needs a server-to-server POST to /services/oauth2/token.
 *
 * This router proxies all calls. Tokens are NEVER stored server-side —
 * the add-in passes its access_token in the Authorization header on every request.
 */
import { Router, Request, Response } from 'express';
import https from 'https';
import http from 'http';

const router = Router();

const SF_LOGIN_URL = process.env.SF_LOGIN_URL || 'https://login.salesforce.com';
const SF_CLIENT_ID = process.env.SF_CLIENT_ID || '';
const SF_API_VERSION = 'v59.0';

// ─── helpers ────────────────────────────────────────────────────────────────

function getInstanceUrl(req: Request): string {
  return (req.headers['x-sf-instance-url'] as string) || '';
}

function getAccessToken(req: Request): string {
  const auth = req.headers['authorization'] || '';
  return auth.replace(/^Bearer\s+/i, '');
}

/** Generic JSON fetch over HTTPS (avoids bundling node-fetch in TS). */
function sfFetch(
  method: string,
  url: string,
  accessToken: string,
  body?: unknown
): Promise<{ status: number; data: unknown }> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const isHttps = parsed.protocol === 'https:';
    const lib = isHttps ? https : http;

    const payload = body ? JSON.stringify(body) : undefined;
    const options: https.RequestOptions = {
      method,
      hostname: parsed.hostname,
      port: parsed.port || (isHttps ? 443 : 80),
      path: parsed.pathname + parsed.search,
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        ...(payload ? { 'Content-Length': Buffer.byteLength(payload) } : {}),
      },
    };

    const req = lib.request(options, (res) => {
      let raw = '';
      res.on('data', (chunk) => { raw += chunk; });
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode || 200, data: JSON.parse(raw) });
        } catch {
          resolve({ status: res.statusCode || 200, data: raw });
        }
      });
    });
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

/** POST form-encoded data (used for OAuth token exchange). */
function sfFormPost(
  url: string,
  params: Record<string, string>
): Promise<{ status: number; data: unknown }> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const payload = new URLSearchParams(params).toString();
    const options: https.RequestOptions = {
      method: 'POST',
      hostname: parsed.hostname,
      port: parsed.port || 443,
      path: parsed.pathname,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Content-Length': Buffer.byteLength(payload),
      },
    };

    const req = https.request(options, (res) => {
      let raw = '';
      res.on('data', (chunk) => { raw += chunk; });
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode || 200, data: JSON.parse(raw) });
        } catch {
          resolve({ status: res.statusCode || 200, data: raw });
        }
      });
    });
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

// ─── OAuth endpoints ─────────────────────────────────────────────────────────

/**
 * POST /api/sf/token
 * Exchange a PKCE authorization code for access + refresh tokens.
 * Body: { code, code_verifier, redirect_uri }
 */
router.post('/token', async (req: Request, res: Response) => {
  const { code, code_verifier, redirect_uri } = req.body as {
    code: string;
    code_verifier: string;
    redirect_uri: string;
  };

  if (!code || !code_verifier || !redirect_uri) {
    res.status(400).json({ error: 'code, code_verifier, and redirect_uri are required' });
    return;
  }

  if (!SF_CLIENT_ID) {
    res.status(500).json({ error: 'SF_CLIENT_ID not configured on server' });
    return;
  }

  try {
    const result = await sfFormPost(`${SF_LOGIN_URL}/services/oauth2/token`, {
      grant_type: 'authorization_code',
      client_id: SF_CLIENT_ID,
      code,
      code_verifier,
      redirect_uri,
    });

    res.status(result.status).json(result.data);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Token exchange failed';
    res.status(500).json({ error: msg });
  }
});

/**
 * POST /api/sf/refresh
 * Use a refresh token to obtain a new access token.
 * Body: { refresh_token }
 */
router.post('/refresh', async (req: Request, res: Response) => {
  const { refresh_token } = req.body as { refresh_token: string };

  if (!refresh_token) {
    res.status(400).json({ error: 'refresh_token is required' });
    return;
  }

  if (!SF_CLIENT_ID) {
    res.status(500).json({ error: 'SF_CLIENT_ID not configured on server' });
    return;
  }

  try {
    const result = await sfFormPost(`${SF_LOGIN_URL}/services/oauth2/token`, {
      grant_type: 'refresh_token',
      client_id: SF_CLIENT_ID,
      refresh_token,
    });

    res.status(result.status).json(result.data);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Token refresh failed';
    res.status(500).json({ error: msg });
  }
});

// ─── Salesforce REST proxy endpoints ─────────────────────────────────────────

/**
 * GET /api/sf/sobjects
 * List all SObjects available to the authenticated user.
 * Requires: Authorization: Bearer <access_token>, X-SF-Instance-URL header
 */
router.get('/sobjects', async (req: Request, res: Response) => {
  const instanceUrl = getInstanceUrl(req);
  const accessToken = getAccessToken(req);

  if (!instanceUrl || !accessToken) {
    res.status(401).json({ error: 'Authorization and X-SF-Instance-URL headers are required' });
    return;
  }

  try {
    const result = await sfFetch(
      'GET',
      `${instanceUrl}/services/data/${SF_API_VERSION}/sobjects/`,
      accessToken
    );
    res.status(result.status).json(result.data);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'SObject list failed';
    res.status(500).json({ error: msg });
  }
});

/**
 * GET /api/sf/describe/:sobject
 * Fetch field metadata for a specific SObject.
 */
router.get('/describe/:sobject', async (req: Request, res: Response) => {
  const instanceUrl = getInstanceUrl(req);
  const accessToken = getAccessToken(req);
  const { sobject } = req.params;

  if (!instanceUrl || !accessToken) {
    res.status(401).json({ error: 'Authorization and X-SF-Instance-URL headers are required' });
    return;
  }

  try {
    const result = await sfFetch(
      'GET',
      `${instanceUrl}/services/data/${SF_API_VERSION}/sobjects/${sobject}/describe/`,
      accessToken
    );
    res.status(result.status).json(result.data);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Describe failed';
    res.status(500).json({ error: msg });
  }
});

/**
 * GET /api/sf/query
 * Execute a SOQL query.
 * Query param: q=SELECT+Id+FROM+Account
 */
router.get('/query', async (req: Request, res: Response) => {
  const instanceUrl = getInstanceUrl(req);
  const accessToken = getAccessToken(req);
  const { q } = req.query as { q: string };

  if (!instanceUrl || !accessToken) {
    res.status(401).json({ error: 'Authorization and X-SF-Instance-URL headers are required' });
    return;
  }

  if (!q) {
    res.status(400).json({ error: 'q (SOQL query) parameter is required' });
    return;
  }

  try {
    const encoded = encodeURIComponent(q);
    const result = await sfFetch(
      'GET',
      `${instanceUrl}/services/data/${SF_API_VERSION}/query/?q=${encoded}`,
      accessToken
    );
    res.status(result.status).json(result.data);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'SOQL query failed';
    res.status(500).json({ error: msg });
  }
});

/**
 * POST /api/sf/contentversion
 * Upload a Word document (.docx) as a Salesforce ContentVersion.
 * Body: { title, base64Content, linkedEntityId? }
 *   - title: display name for the file
 *   - base64Content: base64-encoded .docx binary
 *   - linkedEntityId: optional record Id to link to (e.g. DocumentTemplate__c Id)
 */
router.post('/contentversion', async (req: Request, res: Response) => {
  const instanceUrl = getInstanceUrl(req);
  const accessToken = getAccessToken(req);
  const { title, base64Content, linkedEntityId } = req.body as {
    title: string;
    base64Content: string;
    linkedEntityId?: string;
  };

  if (!instanceUrl || !accessToken) {
    res.status(401).json({ error: 'Authorization and X-SF-Instance-URL headers are required' });
    return;
  }

  if (!title || !base64Content) {
    res.status(400).json({ error: 'title and base64Content are required' });
    return;
  }

  try {
    const payload: Record<string, unknown> = {
      Title: title,
      PathOnClient: `${title}.docx`,
      VersionData: base64Content,
      IsMajorVersion: true,
    };

    if (linkedEntityId) {
      payload.FirstPublishLocationId = linkedEntityId;
    }

    const result = await sfFetch(
      'POST',
      `${instanceUrl}/services/data/${SF_API_VERSION}/sobjects/ContentVersion/`,
      accessToken,
      payload
    );
    res.status(result.status).json(result.data);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'ContentVersion upload failed';
    res.status(500).json({ error: msg });
  }
});

export default router;
