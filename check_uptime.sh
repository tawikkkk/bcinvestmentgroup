#!/bin/bash
# check_uptime.sh - Watchdog for BC Investment Group node server on Hostinger

# Setup paths for non-interactive shell
export PATH=$PATH:/opt/alt/alt-nodejs20/root/usr/bin:/home/u956669014/.npm-global/bin
PM2_PATH="/home/u956669014/.npm/_npx/5f7878ce38f1eb13/node_modules/pm2/bin/pm2"
PROJECT_DIR="/home/u956669014/domains/bcinvestmentgroup.online/public_html"

cd $PROJECT_DIR

# Check if pm2 'investment-system' process is online
STATUS=$($PM2_PATH status investment-system | grep 'online')

if [ -z "$STATUS" ]; then
    echo "$(date): Server down. Restarting..." >> uptime.log
    bash start_server.sh
else
    echo "$(date): Server is online." >> uptime_check.log
fi
