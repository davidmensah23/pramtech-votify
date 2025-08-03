#!/bin/bash
# Log rotation script for PramTech Voting System

LOG_DIR="logs"
DATE=$(date +%Y%m%d)

# Rotate log files
if [ -f "$LOG_DIR/voting_system.log" ]; then
    mv $LOG_DIR/voting_system.log $LOG_DIR/voting_system_$DATE.log
    gzip $LOG_DIR/voting_system_$DATE.log
fi

if [ -f "$LOG_DIR/error.log" ]; then
    mv $LOG_DIR/error.log $LOG_DIR/error_$DATE.log
    gzip $LOG_DIR/error_$DATE.log
fi

# Keep only last 30 days of logs
find $LOG_DIR -name "*.log.gz" -mtime +30 -delete

echo "Log rotation completed"
