# CLM Playbook — Installation & Developer Guide

A native Salesforce Contract Lifecycle Management system with:
- **Google Gemini AI** for contract clause analysis and AI redline suggestions
- **Microsoft Word Add-in** (Office.js) for template authoring, clause insertion, and template upload
- **Salesforce** native data model with custom objects, Lightning Web Components, and Apex
- **Safari/WebKit compatibility** for Word for Mac (WKWebView) and Safari browser

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────┐
│                 CLM Playbook Monorepo                │
│                                                     │
│  frontend/          React 18 + Vite + Tailwind      │
│  backend/           Express + TypeScript            │
│  word-addin/        Office.js React Task Pane       │
│  salesforce-clm/    SFDX project (Apex + LWC)       │
└─────────────────────────────────────────────────────┘

Word Add-in  ──HTTPS──▶  backend  ──────▶  Gemini AI
                            │
                            ▼
                      Salesforce REST API
                      (proxied, no token storage)

Browser UI   ──HTTP──▶  backend  ──────▶  Gemini AI
```

---

## Prerequisites

Install these tools before starting:

| Tool | Minimum Version | Install Command |
|------|----------------|-----------------|
| Node.js | 18 LTS | https://nodejs.org |
| npm | 9+ | bundled with Node.js |
| Git | any | https://git-scm.com |
| Salesforce CLI (`sf`) | 2.x | `npm install -g @salesforce/cli` |
| Microsoft Word | 2019 / Microsoft 365 | — |
| Yeoman + Office generator | latest | `npm install -g yo generator-office` |

**Accounts required:**
- Google account with access to [AI Studio](https://aistudio.google.com) (free tier works)
- Salesforce org — [sign up for a free Developer Edition](https://developer.salesforce.com/signup)

---

## Step 1 — Clone the Repository

```bash
git clone https://github.com/akulkarnisfdc-coder/ClmPlaybook.git
cd ClmPlaybook
```

---

## Step 2 — Install All Dependencies

The repo uses npm workspaces. One command installs all three workspaces:

```bash
npm install
```

This installs dependencies for `frontend/`, `backend/`, and `word-addin/` simultaneously.

---

## Step 3 — Configure Environment Variables

```bash
cp .env.example backend/.env
```

Edit `backend/.env` and fill in the required values:

```bash
# REQUIRED: Google Gemini AI key
GEMINI_API_KEY=AIzaSy...

# Server ports (defaults work for local dev)
PORT=3001
FRONTEND_URL=http://localhost:5173
ADDIN_URL=https://localhost:3002

# REQUIRED for Word Add-in: Salesforce Connected App
SF_CLIENT_ID=3MVG9...
SF_LOGIN_URL=https://login.salesforce.com
```

**Where to get `GEMINI_API_KEY`:**
1. Go to https://aistudio.google.com/app/apikey
2. Click **Create API key**
3. Select a Google Cloud project (or create one)
4. Copy the key — it starts with `AIzaSy`

---

## Step 4 — Create the Salesforce Connected App

This is required for the Word Add-in to authenticate with Salesforce.

1. In your Salesforce org: **Setup → App Manager → New Connected App**
2. Fill in the form:

   | Field | Value |
   |-------|-------|
   | Connected App Name | `CLM Word Add-in` |
   | Contact Email | your email |
   | Enable OAuth Settings | ✅ checked |
   | Callback URL | `https://localhost:3002/callback.html` |
   | OAuth Scopes | `api`, `refresh_token, offline_access` |
   | Enable PKCE | ✅ checked (disables need for client secret) |

3. Click **Save**. Wait 2–10 minutes for propagation.
4. On the app's detail page, copy the **Consumer Key** (not Consumer Secret).
5. Paste it as `SF_CLIENT_ID` in `backend/.env`.

> **Sandbox users:** Change `SF_LOGIN_URL=https://test.salesforce.com` in `backend/.env`
> and use `sf org login web --instance-url https://test.salesforce.com` in Step 5.

---

## Step 5 — Deploy Salesforce Metadata

Authenticate to your org and deploy all objects, Apex classes, LWC components,
Visualforce templates, and permission sets:

```bash
cd salesforce-clm

# Authenticate (opens browser)
sf org login web --alias clm-dev

# Deploy all metadata
sf project deploy start --target-org clm-dev

# Assign permission sets to your user
sf org assign permset --name CLM_Admin --target-org clm-dev

# Return to repo root
cd ..
```

**What gets deployed:**

| Type | Items |
|------|-------|
| Custom Objects | `CLM_Agreement__c`, `DocumentTemplate__c`, `DocumentClause__c`, `DocumentClauseSet__c`, `Obligation__c` |
| Apex Classes | `CLMAgreementController`, `CLMDocumentGenerationController`, `CLMDocumentGenerationService`, `DocumentClauseController`, `DocumentTemplateController`, `ObligationService` |
| LWC Components | `clmAgreementWizard`, `clmDashboard`, `clmDocumentViewer`, `clmGenerateDocument`, `clmClauseLibrary` |
| Visualforce Pages | 10 contract templates (NDA, MSA, SOW, SLA, DPA, FCA, LOI, Customer, Vendor, Employment) |
| Permission Sets | `CLM_Admin`, `CLM_User` |
| Custom Metadata | `CLM_Template_Config__mdt` (10 records) |
| App | `CLM_App` |

---

## Step 6 — Generate HTTPS Dev Certificate (Word Add-in)

Office.js **requires HTTPS** even on localhost. Run this once per developer machine:

```bash
cd word-addin
npm run certs
cd ..
```

This installs a locally-trusted certificate via `office-addin-dev-certs`.

**macOS — if you see certificate warnings in Word:**
```bash
sudo security add-trusted-cert -d -r trustRoot \
  -k /Library/Keychains/System.keychain \
  ~/.office-addin-dev-certs/localhost.crt
```

**Windows — if you see certificate warnings:**
Open PowerShell as Administrator and run:
```powershell
Import-Certificate -FilePath "$env:USERPROFILE\.office-addin-dev-certs\localhost.crt" `
  -CertStoreLocation Cert:\LocalMachine\Root
```

---

## Step 7 — Start Development Servers

### Option A — Web frontend only (no Word add-in)

```bash
./start.sh
```

| Server | URL |
|--------|-----|
| Frontend (React) | http://localhost:5173 |
| Backend API | http://localhost:3001 |

### Option B — Web frontend + Word add-in

```bash
START_ADDIN=1 ./start.sh
```

| Server | URL |
|--------|-----|
| Frontend (React) | http://localhost:5173 |
| Backend API | http://localhost:3001 |
| Word Add-in | https://localhost:3002 |

### Option C — Using npm workspace scripts directly

```bash
# All three servers in parallel
npm run dev

# Web only (no add-in)
npm run dev:web

# Backend + add-in only
npm run dev:addin

# Individual servers
npm run dev:backend   # Express API on port 3001
npm run dev:frontend  # Vite on port 5173
npm run dev:addin-only  # webpack-dev-server on port 3002
```

---

## Step 8 — Sideload the Word Add-in

The add-in task pane must be loaded into Word manually during development.

### Mac (Word 365 / 2019)

1. Open Word and create a blank document
2. **Insert tab → Add-ins → My Add-ins → Upload My Add-in**
3. Browse to `word-addin/manifest.xml` → click **Upload**
4. The "CLM Playbook" button appears in the **Home tab** ribbon

### Windows (Word 365 / 2019)

1. Copy `word-addin/manifest.xml` to a **shared network folder**
2. Word → **File → Options → Trust Center → Trust Center Settings →
   Trusted Add-in Catalogs**
3. Add the network folder URL → check **Show in Menu** → OK
4. Restart Word
5. **Insert → My Add-ins → CLM Word Add-in → Add**

### Word Online (browser)

Word Online does not support manifest sideloading from a local file.
For production, publish through the Microsoft 365 Admin Center organization
catalog or AppSource.

---

## Step 9 — Using the Word Add-in

Once sideloaded, click **Open CLM** in the Word ribbon. The task pane has four tabs:

| Tab | Purpose |
|-----|---------|
| **Fields** | Browse Salesforce objects and insert field placeholders as ContentControls (e.g. `{{CLM_Agreement__c.Counterparty_Name__c}}`) |
| **Clauses** | Browse and insert approved clauses from the `DocumentClause__c` library |
| **Upload** | Export the current document as `.docx` and save it as a `ContentVersion` in Salesforce |
| **AI** | Paste a clause, click Analyse — Gemini reviews risks and suggests improved language |

**First use:** Click **Sign in with Salesforce**. A popup opens Salesforce login.
After authentication, the popup closes and you return to the task pane.

---

## Step 10 — Testing Gemini Integration

```bash
# Health check — should show hasApiKey: true
curl http://localhost:3001/api/health

# Clause suggest endpoint
curl -X POST http://localhost:3001/api/gemini/suggest \
  -H "Content-Type: application/json" \
  -d '{"clauseText": "The parties agree to binding arbitration in all disputes."}'
```

A successful response looks like:
```json
{
  "suggestion": "Any dispute arising out of or in connection with this Agreement...",
  "explanation": "The original clause is overly broad. The revised language specifies..."
}
```

---

## Step 11 — Safari / WebKit Testing

### React Frontend in Safari

The `@vitejs/plugin-legacy` plugin (added to `frontend/vite.config.ts`) automatically
generates two bundles:
- `*.js` — ES module bundle for modern browsers
- `*-legacy.js` — transpiled ES5 bundle for Safari 13+

To verify: Open http://localhost:5173 in Safari, open DevTools → Network.
You should see a `*-legacy.js` file loaded for older Safari versions.

### Word Add-in in Word for Mac

Word for Mac uses **WKWebView** (WebKit engine). The polyfills in
`word-addin/src/polyfills.ts` ensure compatibility:

- `core-js/stable` — ES6+ built-ins (Array.from, URLSearchParams, etc.)
- `whatwg-fetch` — window.fetch polyfill for Safari < 14
- `promise-polyfill` — Promise edge-case fixes
- `crypto.webkitSubtle` shim — for PKCE SHA-256 code challenge on older macOS

**To debug the add-in in Safari:**
1. Open Word on Mac with the add-in loaded
2. Open Safari → **Develop menu → [Your Machine] → Microsoft Word → Taskpane**
3. Safari Web Inspector opens — you can inspect DOM, console, network

**Common Safari-specific issues:**

| Error | Cause | Fix |
|-------|-------|-----|
| `TypeError: crypto.subtle is undefined` | Old WKWebView (macOS < 12) | Confirm `webkitSubtle` shim is first in `polyfills.ts` |
| `ReferenceError: fetch is not defined` | Safari < 14 | Confirm `whatwg-fetch` import is in `polyfills.ts` |
| `TypeError: Promise.allSettled is not a function` | Safari 13 | Confirm `core-js/stable` import in `polyfills.ts` |

---

## Troubleshooting

| Problem | Likely Cause | Fix |
|---------|-------------|-----|
| `GEMINI_API_KEY environment variable is not set` | Missing `.env` | `cp .env.example backend/.env` and set key |
| `ERR_CERT_AUTHORITY_INVALID` in Word | Dev cert not trusted | Re-run `npm run certs` in `word-addin/` |
| CORS error from add-in | `ADDIN_URL` mismatch | Ensure `ADDIN_URL=https://localhost:3002` in `backend/.env` |
| `Login popup closed before completing` | SF Connected App callback wrong | Verify callback URL is `https://localhost:3002/callback.html` |
| `redirect_uri_mismatch` | Wrong callback registered | Salesforce Setup → App Manager → edit your Connected App |
| `sf project deploy` fails on objects | API version | Check `sfdx-project.json` has `"sourceApiVersion": "59.0"` |
| Word add-in blank screen | Cert not trusted or port conflict | Check https://localhost:3002 directly in Safari |
| `SF_CLIENT_ID not configured` | Missing env var | Add `SF_CLIENT_ID=3MVG9...` to `backend/.env` |

---

## Project Structure

```
ClmPlaybook/
├── backend/                    Express + TypeScript API
│   └── src/
│       ├── index.ts            Server entry, CORS, route registration
│       ├── services/
│       │   ├── geminiService.ts   Gemini AI clause analysis (replaces Claude)
│       │   ├── documentParser.ts  PDF / DOCX parsing
│       │   ├── chunkingService.ts Keyword-based chunk selection
│       │   └── playbookService.ts CRUD for compliance playbooks
│       └── routes/
│           ├── analyze.ts      POST /api/analyze  (SSE streaming)
│           ├── upload.ts       POST /api/upload
│           ├── playbooks.ts    CRUD /api/playbooks
│           ├── salesforce.ts   Salesforce REST proxy /api/sf/*
│           └── gemini.ts       POST /api/gemini/suggest
│
├── frontend/                   React 18 + Vite + Tailwind
│   ├── vite.config.ts          @vitejs/plugin-legacy (Safari 13+)
│   └── .browserslistrc
│
├── word-addin/                 Office.js React Task Pane
│   ├── manifest.xml            Add-in manifest (sideload into Word)
│   ├── webpack.config.js       HTTPS dev server on port 3002
│   ├── .browserslistrc         Safari 13 + iOS 13 targets
│   └── src/
│       ├── polyfills.ts        core-js + fetch + crypto.subtle shims
│       └── taskpane/
│           ├── App.tsx         Tab router (Fields / Clauses / Upload / AI)
│           ├── components/
│           │   ├── Login.tsx        Salesforce OAuth PKCE login UI
│           │   ├── ObjectBrowser.tsx SObject field browser + ContentControl inserter
│           │   ├── ClauseLibrary.tsx Browse + insert DocumentClause__c records
│           │   ├── UploadTemplate.tsx Export .docx to Salesforce ContentVersion
│           │   └── GeminiPanel.tsx   AI clause review via Gemini
│           └── services/
│               ├── sfAuth.ts   PKCE flow (code_verifier, SHA-256, sessionStorage)
│               ├── sfApi.ts    Proxied Salesforce REST calls
│               ├── wordApi.ts  Office.js ContentControl helpers
│               └── geminiAddin.ts POST /api/gemini/suggest
│
└── salesforce-clm/             Salesforce DX project
    └── force-app/main/default/
        ├── objects/
        │   ├── CLM_Agreement__c/      Core agreement (10 record types)
        │   ├── DocumentTemplate__c/   Word template registry
        │   ├── DocumentClause__c/     Clause library
        │   ├── DocumentClauseSet__c/  Template-clause groupings
        │   └── Obligation__c/         Post-execution tracking
        ├── classes/
        │   ├── CLMDocumentGenerationController.cls
        │   ├── CLMDocumentGenerationService.cls
        │   ├── CLMAgreementController.cls
        │   ├── DocumentClauseController.cls  ← NEW
        │   ├── DocumentTemplateController.cls ← NEW
        │   └── ObligationService.cls          ← NEW
        ├── lwc/
        │   ├── clmAgreementWizard/
        │   ├── clmDashboard/
        │   ├── clmDocumentViewer/
        │   ├── clmGenerateDocument/
        │   └── clmClauseLibrary/              ← NEW
        └── pages/                  10 Visualforce contract templates
```

---

## Development Workflow

### Adding a new contract template

1. Create a new Visualforce page in `salesforce-clm/force-app/main/default/pages/`
   using the naming convention `CLM_<Type>Template.page`.
2. Add a corresponding `CLM_Template_Config__mdt` custom metadata record in
   `salesforce-clm/force-app/main/default/customMetadata/`.
3. Add a new Record Type for `CLM_Agreement__c` in
   `salesforce-clm/force-app/main/default/objects/CLM_Agreement__c/recordTypes/`.
4. Deploy: `sf project deploy start --target-org clm-dev`

### Adding a new clause to the library

1. In Salesforce, navigate to the **CLM App → Document Clauses** tab.
2. Click **New** and fill in Name, Category, Severity, Clause Text, and Keywords.
3. To link as a fallback, set **Is Fallback = true** and select a **Parent Clause**.

Alternatively, use the Data Loader or SFDX data commands for bulk import.

### Updating Gemini model or prompt

Edit `backend/src/services/geminiService.ts` — change the `model` string
(e.g. `gemini-1.5-flash` for faster / lower-cost analysis) or adjust the prompt
for different analysis personas.

---

## Security Notes

- **Tokens are not stored server-side.** The backend Salesforce proxy reads
  `Authorization` and `X-SF-Instance-URL` headers per request and forwards them.
- **PKCE prevents authorization code interception.** No client secret is used;
  the `code_verifier` is stored only in `sessionStorage` (cleared on window close).
- **SessionStorage vs localStorage.** OAuth tokens use `sessionStorage` because
  Office add-in WebViews have inconsistent `localStorage` persistence across
  Word sessions. Tokens are cleared when the task pane closes.
- **Never commit `backend/.env`** — it contains your Gemini API key.
  The `.gitignore` already excludes `*.env`.
