#!/bin/bash
echo "🛑 Stopping Demo Unit Pro System..."
lsof -ti:5001 | xargs kill -9 2>/dev/null
lsof -ti:3000 | xargs kill -9 2>/dev/null
echo "✅ Stopped"
