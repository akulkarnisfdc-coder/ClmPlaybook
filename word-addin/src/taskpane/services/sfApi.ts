/**
 * Salesforce REST API client (proxied through the Node.js backend).
 *
 * All calls pass the access_token and instance_url as headers so the
 * backend can forward them without storing server-side state.
 */
import { getAccessToken, getInstanceUrl, refreshToken } from './sfAuth';

const BACKEND_URL = 'http://localhost:3001';

interface SObject {
  name: string;
  label: string;
  labelPlural: string;
  queryable: boolean;
  createable: boolean;
}

interface SObjectField {
  name: string;
  label: string;
  type: string;
  length?: number;
  updateable: boolean;
  createable: boolean;
}

interface SObjectDescribe {
  name: string;
  label: string;
  fields: SObjectField[];
}

interface DocumentClause {
  Id: string;
  Name: string;
  Clause_Text__c: string;
  Category__c: string;
  Severity__c: string;
  Keywords__c: string;
  Is_Fallback__c: boolean;
  Agreement_Record_Types__c: string;
}

// ─── Auth headers helper ─────────────────────────────────────────────────────

function authHeaders(): Record<string, string> {
  const token = getAccessToken();
  const instanceUrl = getInstanceUrl();
  if (!token || !instanceUrl) {
    throw new Error('Not authenticated. Please sign in to Salesforce.');
  }
  return {
    'Authorization': `Bearer ${token}`,
    'X-SF-Instance-URL': instanceUrl,
    'Content-Type': 'application/json',
  };
}

/** Wraps fetch with automatic token refresh on 401. */
async function sfFetch(
  path: string,
  options: RequestInit = {}
): Promise<Response> {
  const res = await fetch(`${BACKEND_URL}${path}`, {
    ...options,
    headers: { ...authHeaders(), ...(options.headers || {}) },
  });

  if (res.status === 401) {
    // Try refreshing the token once
    await refreshToken();
    return fetch(`${BACKEND_URL}${path}`, {
      ...options,
      headers: { ...authHeaders(), ...(options.headers || {}) },
    });
  }

  return res;
}

// ─── SObject discovery ───────────────────────────────────────────────────────

export async function listSObjects(): Promise<SObject[]> {
  const res = await sfFetch('/api/sf/sobjects');
  if (!res.ok) throw new Error(`Failed to list SObjects: ${res.statusText}`);
  const data = await res.json() as { sobjects: SObject[] };
  // Filter to queryable, non-feed objects
  return data.sobjects.filter(o => o.queryable && !o.name.endsWith('Feed'));
}

export async function describeSObject(sobjectName: string): Promise<SObjectDescribe> {
  const res = await sfFetch(`/api/sf/describe/${encodeURIComponent(sobjectName)}`);
  if (!res.ok) throw new Error(`Failed to describe ${sobjectName}: ${res.statusText}`);
  return res.json() as Promise<SObjectDescribe>;
}

// ─── Clause library ──────────────────────────────────────────────────────────

export async function queryClauses(category?: string): Promise<DocumentClause[]> {
  let q = 'SELECT Id, Name, Clause_Text__c, Category__c, Severity__c, Keywords__c, Is_Fallback__c, Agreement_Record_Types__c FROM DocumentClause__c';
  if (category) {
    q += ` WHERE Category__c = '${category.replace(/'/g, "\\'")}'`;
  }
  q += ' ORDER BY Name LIMIT 200';

  const res = await sfFetch(`/api/sf/query?q=${encodeURIComponent(q)}`);
  if (!res.ok) throw new Error(`Clause query failed: ${res.statusText}`);
  const data = await res.json() as { records: DocumentClause[] };
  return data.records;
}

export async function searchClauses(term: string): Promise<DocumentClause[]> {
  const q = `SELECT Id, Name, Clause_Text__c, Category__c, Severity__c FROM DocumentClause__c WHERE Name LIKE '%${term.replace(/'/g, "\\'")}%' OR Keywords__c LIKE '%${term.replace(/'/g, "\\'")}%' LIMIT 50`;
  const res = await sfFetch(`/api/sf/query?q=${encodeURIComponent(q)}`);
  if (!res.ok) throw new Error(`Clause search failed: ${res.statusText}`);
  const data = await res.json() as { records: DocumentClause[] };
  return data.records;
}

// ─── Template upload ─────────────────────────────────────────────────────────

export async function uploadTemplate(
  title: string,
  base64Content: string,
  linkedEntityId?: string
): Promise<{ id: string }> {
  const res = await sfFetch('/api/sf/contentversion', {
    method: 'POST',
    body: JSON.stringify({ title, base64Content, linkedEntityId }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(`Upload failed: ${(err as any).error || res.statusText}`);
  }
  return res.json();
}
