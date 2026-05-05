#!/bin/bash
# Auto-deploy watcher — polls for file changes and deploys automatically
# No dependencies needed — works on any Mac
# Usage: sh watch_deploy.sh

PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
COOLDOWN=5
HASH_FILE="/tmp/.investment_deploy_hash"

echo "🔄 Auto-deploy watcher started"
echo "📁 Watching: $PROJECT_DIR"
echo "⏱️  Checking every ${COOLDOWN}s"
echo "Press Ctrl+C to stop"
echo ""

# Get hash of all tracked files
get_hash() {
  find "$PROJECT_DIR" \
    -path '*/node_modules' -prune -o \
    -path '*/.git' -prune -o \
    -path '*/data' -prune -o \
    -name '*.exp' -prune -o \
    -name 'watch_deploy.sh' -prune -o \
    \( -name '*.js' -o -name '*.html' -o -name '*.css' -o -name '*.json' \) \
    -newer "$HASH_FILE" -print 2>/dev/null
}

# Initialize hash file
touch "$HASH_FILE"

while true; do
  CHANGED=$(get_hash)
  
  if [ -n "$CHANGED" ]; then
    FILE_COUNT=$(echo "$CHANGED" | wc -l | tr -d ' ')
    FIRST_FILE=$(echo "$CHANGED" | head -1 | xargs basename)
    
    echo ""
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo "📦 ${FILE_COUNT} file(s) changed (${FIRST_FILE}...)"
    echo "🚀 Deploying at $(date '+%H:%M:%S')..."
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    
    touch "$HASH_FILE"
    
    cd "$PROJECT_DIR" && sh deploy.sh && sh restart_remote.sh
    
    if [ $? -eq 0 ]; then
      echo "✅ Deploy complete at $(date '+%H:%M:%S')"
    else
      echo "❌ Deploy FAILED at $(date '+%H:%M:%S')"
    fi
    echo ""
  fi
  
  sleep $COOLDOWN
done
