#!/bin/bash
# deploy.sh
# BC Investment Group — Automation Script (SSH Key Based)

set -e

# --- Configuration ---
SERVER_USER="u956669014"
SERVER_HOST="145.79.25.138"
SERVER_PORT="65002"
REMOTE_PATH="~/domains/bcinvestmentgroup.online/public_html"
PM2_PATH="/home/u956669014/.npm/_npx/5f7878ce38f1eb13/node_modules/pm2/bin/pm2"
PROCESS_NAME="investment-system"

echo "🚀 Starting Deployment for BC Investment Group..."

# 1. Sync files via rsync (Excludes databases and ephemeral data)
echo "📦 Syncing files..."
rsync -avz --delete \
    --exclude "public/uploads" \
    --exclude "uploads" \
    --exclude "data" \
    --exclude "*.db*" \
    --exclude "node_modules" \
    --exclude ".git" \
    --exclude "app.log" \
    --exclude "*.exp" \
    --exclude "remote_code" \
    --exclude "deploy.sh" \
    -e "ssh -p $SERVER_PORT -i ssh/id_ed25519" ./ $SERVER_USER@$SERVER_HOST:$REMOTE_PATH/

# 2. Remote command execution (non-interactive via SSH Key)
echo "⚙️  Executing remote configuration and reload..."
ssh -p $SERVER_PORT -i ssh/id_ed25519 $SERVER_USER@$SERVER_HOST << EOF
    set -e
    cd $REMOTE_PATH
    
    # Update PATH for Node.js/PM2
    export PATH=\$PATH:/opt/alt/alt-nodejs20/root/usr/bin:/home/u956669014/.npm-global/bin
    
    # Sync Public Assets to Root (Hostinger Logic)
    echo "🔗 Mapping public assets to root..."
    mkdir -p js css
    cp -r public/js/*.js js/ 2>/dev/null || true
    cp -r public/css/*.css css/ 2>/dev/null || true
    cp public/*.png . 2>/dev/null || true
    cp public/*.jpg . 2>/dev/null || true
    cp public/*.ico . 2>/dev/null || true
    cp public/*.webp . 2>/dev/null || true
    cp public/index.html index.html 2>/dev/null || true
    
    # Install dependencies
    echo "📥 Installing dependencies..."
    npm install --no-audit --no-fund
    
    # Zero-Downtime PM2 Reload
    echo "🔄 Reloading application..."
    if $PM2_PATH describe $PROCESS_NAME > /dev/null 2>&1; then
        $PM2_PATH reload $PROCESS_NAME
    else
        echo "⚠️  Process $PROCESS_NAME not found. Starting fresh..."
        $PM2_PATH start server.js --name $PROCESS_NAME
    fi
    
    $PM2_PATH save
    echo "✅ Remote deployment commands complete."
EOF

echo "✨ Deployment Finished Successfully!"
