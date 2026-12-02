# Blood Bank Management System

A small full-stack web app for tracking blood unit inventory: React + Vite + Tailwind CSS on the frontend, Node.js + Express REST API on the backend, PostgreSQL for storage.

## Setup

Requires Node.js 18+ and PostgreSQL.

```bash
createdb bloodbank

cd server
cp .env.example .env      # set DATABASE_URL
npm install
npm run seed              # creates tables and demo data
npm run dev               # API on http://localhost:4000

cd ../client
npm install
npm run dev               # UI on http://localhost:5174
```

Demo login: `staff@bloodbank.test` / `password123` (also `lab@bloodbank.test`).

## Database

- `staff`: staff accounts (bcrypt-hashed passwords)
- `blood_units`: unit code, blood type, received date, expiration date, issued timestamp
- `transactions`: Received / Issued log linked to a unit and staff member

Unit status is computed from the dates, so it is always current: Issued if issued, Expired if past the expiration date, Expiring soon if within 7 days, otherwise Available.

## API

All routes except login need a `Bearer` token.

| Method | Route | Purpose |
| --- | --- | --- |
| POST | `/api/auth/login` | Sign in, returns JWT |
| GET | `/api/auth/me` | Current staff member |
| GET | `/api/dashboard` | Totals, availability by type, expiration alerts |
| GET | `/api/units?type=&status=&q=` | List and filter units |
| POST | `/api/units` | Add a unit (logs a Received transaction) |
| POST | `/api/units/:id/issue` | Issue a unit (rejected if expired or already issued) |
| GET | `/api/transactions` | Transaction history |
