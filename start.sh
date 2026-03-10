#!/bin/bash
set -e

echo ""
echo "╔══════════════════════════════════════════╗"
echo "║       ContractIQ — Quick Start           ║"
echo "╚══════════════════════════════════════════╝"
echo ""

# Check Node.js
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

# Check API key
if [ -z "$ANTHROPIC_API_KEY" ] && [ ! -f "backend/.env" ]; then
  echo ""
  echo "⚠️  No Anthropic API key found."
  echo "   Get one at: https://console.anthropic.com/"
  echo ""
  read -p "   Paste your API key (sk-ant-...): " APIKEY
  echo "ANTHROPIC_API_KEY=$APIKEY" > backend/.env
  echo "PORT=3001" >> backend/.env
  echo "FRONTEND_URL=http://localhost:5173" >> backend/.env
  echo "✅ API key saved to backend/.env"
elif [ ! -f "backend/.env" ]; then
  echo "ANTHROPIC_API_KEY=$ANTHROPIC_API_KEY" > backend/.env
  echo "PORT=3001" >> backend/.env
  echo "FRONTEND_URL=http://localhost:5173" >> backend/.env
  echo "✅ API key saved from environment"
else
  echo "✅ backend/.env found"
fi

echo ""
echo "📦 Installing dependencies..."
npm install --silent 2>/dev/null || npm install

echo ""
echo "🚀 Starting ContractIQ..."
echo ""
echo "   Frontend: http://localhost:5173"
echo "   Backend:  http://localhost:3001"
echo ""
echo "   Press Ctrl+C to stop"
echo ""

# Run both servers
(
  cd backend
  NODE_PATH=../node_modules npx ts-node-dev --respawn --transpile-only src/index.ts 2>&1 | sed 's/^/[API] /'
) &

(
  cd frontend
  npm run dev 2>&1 | sed 's/^/[UI]  /'
) &

wait
