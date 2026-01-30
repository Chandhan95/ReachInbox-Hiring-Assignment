#!/bin/bash

# Email Scheduler - Setup Script
# This script sets up the entire development environment

set -e

echo "🚀 Email Scheduler Setup"
echo "======================="
echo ""

# Check prerequisites
echo "📋 Checking prerequisites..."

if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18 or higher."
    exit 1
fi

if ! command -v docker &> /dev/null; then
    echo "⚠️  Docker is not installed. You'll need to install PostgreSQL and Redis manually."
fi

echo "✅ Prerequisites OK"
echo ""

# Start infrastructure
if command -v docker &> /dev/null; then
    echo "🐳 Starting Docker containers (PostgreSQL, Redis)..."
    docker-compose up -d
    sleep 5
    echo "✅ Containers started"
    echo ""
fi

# Setup Backend
echo "📦 Setting up Backend..."
cd backend
cp .env.example .env
npm install
echo "✅ Backend setup complete"
echo ""

# Setup Frontend
echo "📦 Setting up Frontend..."
cd ../frontend
cp .env.example .env.local
npm install
echo "✅ Frontend setup complete"
echo ""

echo "✅ Setup complete!"
echo ""
echo "Next steps:"
echo "1. Update backend/.env with your Ethereal Email credentials"
echo "2. Start the backend: cd backend && npm run dev"
echo "3. Start the frontend: cd frontend && npm run dev"
echo ""
echo "🌐 Dashboard: http://localhost:3001"
echo "📡 API: http://localhost:3000"
echo ""
