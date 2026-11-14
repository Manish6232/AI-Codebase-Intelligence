#!/usr/bin/env bash
set -e

echo "=========================================================="
echo " Starting DevMind AI Codebase Assistant"
echo "=========================================================="

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Start Backend
echo "Starting FastAPI Backend on http://127.0.0.1:8000..."
cd "$ROOT_DIR/backend"
if [ ! -d "venv" ]; then
    python3 -m venv venv
    ./venv/bin/pip install -r requirements.txt
fi
./venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000 &
BACKEND_PID=$!

# Trap signals to kill child processes on exit
trap "echo 'Shutting down DevMind...'; kill $BACKEND_PID 2>/dev/null || true; exit" INT TERM EXIT

# Start Frontend
echo "Starting Next.js Frontend on http://localhost:3000..."
cd "$ROOT_DIR/frontend"
if [ ! -d "node_modules" ]; then
    npm install
fi
npm run dev &
FRONTEND_PID=$!

trap "echo 'Shutting down DevMind...'; kill $BACKEND_PID $FRONTEND_PID 2>/dev/null || true; exit" INT TERM EXIT

echo ""
echo "DevMind is running!"
echo "-> Frontend: http://localhost:3000"
echo "-> Backend API & Swagger: http://127.0.0.1:8000/docs"
echo "Press Ctrl+C to stop."
echo ""

wait $FRONTEND_PID $BACKEND_PID

