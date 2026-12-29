# EasyLab - Sample Collection & Test Management System

## Project Structure

```
easylab/
├── backend/          # Node.js Express API
├── frontend/         # React + TypeScript + Tailwind CSS
└── SETUP.md
```

## Prerequisites

- **Node.js** 18+
- **MySQL** 5.7+ / 8.0+
- **npm** or **yarn**

## Setup Steps

### 1. Database

```bash
# Create the database
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS easylab;"

# Run the schema
mysql -u root -p easylab < backend/database/setup.sql
```

### 2. Backend

```bash
cd backend
npm install

# Configure environment (default .env is ready)
# Edit .env if your MySQL credentials differ
#   DB_HOST=localhost
#   DB_USER=root
#   DB_PASSWORD=your_password
#   DB_NAME=easylab

npm start
# API runs on http://localhost:5000
```

### 3. Frontend

```bash
cd frontend
npm install

npm run dev
# App runs on http://localhost:3000
```

### 4. Create Admin Account

The setup.sql creates a default admin:

| Field    | Value                  |
|----------|------------------------|
| Email    | admin@easylab.com     |
| Password | admin123              |

Login at http://localhost:3000/login with these credentials.

## Running in Production

```bash
# Frontend build
cd frontend
npm run build
# Output in frontend/dist/ - serve with any static server

# Backend
cd backend
NODE_ENV=production npm start
```

## API Endpoints (Quick Reference)

| Method | Endpoint                  | Description            | Access  |
|--------|---------------------------|------------------------|---------|
| POST   | /api/auth/signup          | Register               | Public  |
| POST   | /api/auth/login           | Login                  | Public  |
| GET    | /api/auth/me              | Current user           | Auth    |
| GET    | /api/tests                | List tests             | Public  |
| POST   | /api/tests                | Add test               | Admin   |
| PUT    | /api/tests/:id            | Update test            | Admin   |
| DELETE | /api/tests/:id            | Delete test            | Admin   |
| GET    | /api/staff/all            | Active staff list      | Public  |
| POST   | /api/staff                | Add staff              | Admin   |
| POST   | /api/collections          | Create collection      | Auth    |
| GET    | /api/collections          | List collections       | Auth    |
| POST   | /api/payments             | Record payment         | Admin   |
| GET    | /api/dashboard/admin      | Admin dashboard stats  | Admin   |
| GET    | /api/dashboard/user       | User dashboard stats   | Auth    |
| GET    | /api/reports/daily        | Daily report           | Admin   |
| GET    | /api/reports/export.csv   | Export report CSV      | Admin   |
| POST   | /api/upload               | Upload photo           | Auth    |
