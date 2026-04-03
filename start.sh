#!/bin/bash
set -e

echo ""
echo "╔══════════════════════════════════════════╗"
echo "║       CLM Playbook — Quick Start         ║"
echo "╚══════════════════════════════════════════╝"
echo ""

# ── Check Node.js ──────────────────────────────────────────────────
if ! command -v node &> /dev/null; then
  echo "❌ Node.js is required. Install from https://nodejs.org (v18+)"
  exit 1
fi

NODE_VER=$(node -e "console.log(parseInt(process.version.slice(1)))")
if [ "$NODE_VER" -lt 18 ]; then
  echo "❌ Node.js 18+ required. Current: $(node -v)"
  exit 1
fi

echo "✅ Node.js $(node -v) detected"

# ── Check / create backend/.env ────────────────────────────────────
if [ -z "$GEMINI_API_KEY" ] && [ ! -f "backend/.env" ]; then
  echo ""
  echo "⚠️  No Gemini API key found."
  echo "   Get one at: https://aistudio.google.com/app/apikey"
  echo ""
  read -rp "   Paste your Gemini API key (AIzaSy...): " APIKEY
  {
    echo "GEMINI_API_KEY=$APIKEY"
    echo "PORT=3001"
    echo "FRONTEND_URL=http://localhost:5173"
    echo "ADDIN_URL=https://localhost:3002"
  } > backend/.env
  echo "✅ API key saved to backend/.env"
elif [ ! -f "backend/.env" ]; then
  {
    echo "GEMINI_API_KEY=$GEMINI_API_KEY"
    echo "PORT=3001"
    echo "FRONTEND_URL=http://localhost:5173"
    echo "ADDIN_URL=https://localhost:3002"
  } > backend/.env
  echo "✅ API key saved from environment"
else
  echo "✅ backend/.env found"
fi

# Prompt for Salesforce Connected App client ID if not set
if ! grep -q "SF_CLIENT_ID" backend/.env 2>/dev/null; then
  echo ""
  echo "⚠️  SF_CLIENT_ID not set in backend/.env"
  echo "   Word Add-in Salesforce login will not work until you add it."
  echo "   See INSTALL.md Step 4 for setup instructions."
  echo ""
fi

# ── Install dependencies ────────────────────────────────────────────
echo ""
echo "📦 Installing dependencies..."
npm install --silent 2>/dev/null || npm install

# ── Start servers ───────────────────────────────────────────────────
echo ""
echo "🚀 Starting CLM Playbook..."
echo ""
echo "   Frontend:   http://localhost:5173"
echo "   Backend:    http://localhost:3001/api/health"

START_ADDIN="${START_ADDIN:-0}"
if [ "$START_ADDIN" = "1" ]; then
  echo "   Word Add-in: https://localhost:3002  (sideload manifest.xml in Word)"
fi

echo ""
echo "   Press Ctrl+C to stop all servers"
echo ""

# ── Backend ─────────────────────────────────────────────────────────
(
  cd backend
  NODE_PATH=../node_modules npx ts-node-dev --respawn --transpile-only src/index.ts 2>&1 | sed 's/^/[API] /'
) &

# ── Frontend ────────────────────────────────────────────────────────
(
  cd frontend
  npm run dev 2>&1 | sed 's/^/[UI]  /'
) &

# ── Word Add-in (opt-in) ────────────────────────────────────────────
if [ "$START_ADDIN" = "1" ]; then
  (
    cd word-addin
    npm run dev 2>&1 | sed 's/^/[ADD] /'
  ) &
fi

wait
