#!/bin/bash
# Double-click to pull the latest content and start the local site.

cd "$(dirname "$0")" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"

echo "-> Getting the latest content from GitHub..."
if ! git pull --ff-only; then
  echo "   Could not update; using the current local copy."
fi

if [ ! -d node_modules ] || [ package-lock.json -nt node_modules/.package-lock.json ]; then
  echo "-> Installing dependencies..."
  npm install
fi

if [ ! -f .env ]; then
  echo "-> Warning: .env is missing; the Keystatic editor will not work."
  echo "   Copy .env.example to .env and fill in the GitHub App values."
fi

# Never start a second server on another port: an existing dev server on 4321
# already serves the latest content and a duplicate would hide which URL is
# actually being viewed (and can show a stale tab).
if curl -fsS -o /dev/null "http://localhost:4321/"; then
  echo "-> A local server is already running at http://localhost:4321/"
  echo "   Opening it in your browser..."
  open "http://localhost:4321/"
  sleep 3
  exit 0
fi

echo
echo "-> Local site:     http://localhost:4321/"
echo "-> Content editor: http://localhost:4321/keystatic/"
echo "   Press Ctrl+C to stop."
echo

open "http://localhost:4321/"
npm run dev

echo
read -n 1 -s -r -p "Server stopped. Press any key to close this window..."
