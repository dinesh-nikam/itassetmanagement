#!/bin/bash

echo "🚀 Starting Demo Unit Pro System..."
echo ""

# Kill existing processes
lsof -ti:5001 | xargs kill -9 2>/dev/null
lsof -ti:3000 | xargs kill -9 2>/dev/null

# Start PostgreSQL
brew services start postgresql

# Start backend
cd ~/Desktop/demo-unit-pro/backend
npm run dev > /tmp/backend-pro.log 2>&1 &
BACKEND_PID=$!

# Wait for backend
sleep 5

# Create admin user
node scripts/createAdmin.js

# Start frontend
cd ~/Desktop/demo-unit-pro/frontend
npm start > /tmp/frontend-pro.log 2>&1 &
FRONTEND_PID=$!

echo ""
echo "✅ System is ready!"
echo "📱 Frontend: http://localhost:3000"
echo "🔧 Backend API: http://localhost:5001"
echo ""
echo "Login: admin / admin123"
echo ""
echo "To stop: ./stop.sh"
