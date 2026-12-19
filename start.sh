#!/bin/sh
# Start CampusMatch. Usage: sh start.sh
cd "$(dirname "$0")/server" && node src/index.js
