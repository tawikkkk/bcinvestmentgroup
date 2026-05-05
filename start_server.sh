#!/bin/bash
# start_server.sh on remote (Robust Path Handling)

# Add Node.js and global NPM binaries to PATH
export PATH=$PATH:/opt/alt/alt-nodejs20/root/usr/bin:/home/u956669014/.npm-global/bin

# Correct directory
cd ~/domains/bcinvestmentgroup.online/public_html

# Use absolute PM2 path just in case
PM2_PATH="/home/u956669014/.npm/_npx/5f7878ce38f1eb13/node_modules/pm2/bin/pm2"
PROCESS_NAME="investment-system"

echo "Using PATH: $PATH"
echo "Installing dependencies..."
npm install --no-audit --no-fund

echo "Starting server..."

$PM2_PATH delete $PROCESS_NAME 2>/dev/null || true
$PM2_PATH start server.js --name $PROCESS_NAME
$PM2_PATH save
$PM2_PATH list
