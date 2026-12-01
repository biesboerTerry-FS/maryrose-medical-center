# MaryRose Medical Center

Clinical intake and triage demo app (portfolio project).

## Stack
- **Server**: Node.js, Express, Mongoose
- **Client**: React + Vite
- **Database**: MongoDB (`MONGODB_URI`, defaults to local `mongodb://127.0.0.1:27018/maryrose`)

## Features
- Public queue displays **first name + last initial** only.
- Staff/Admin login or demo access.
- Detailed intake: demographics, address, emergency contact, insurance, allergies/conditions/medications, history note, initial billing.
- Staff triage board with patient detail modal: demographics, history, insurance, clinical summary.
- Billing & adjustments: charges, adjustments, payments/refunds, balance, ledger entries.
- Admin dashboard: status/priority stats, outstanding balance, patient records table, demo reset.

## Demo accounts
- Staff: `staff@maryrose.demo` / `demo1234`
- Admin: `admin@maryrose.demo` / `demo1234`

## Local run
1. Start MongoDB (local example):
   ```bash
   mongod --dbpath ./.mongo-data --port 27018 --bind_ip 127.0.0.1
   ```
2. Server:
   ```bash
   cd server
   npm install
   MONGODB_URI=mongodb://127.0.0.1:27018/maryrose npm run dev
   ```
3. Client:
   ```bash
   cd client
   npm install
   npm run dev
   ```
4. Open `http://127.0.0.1:5177` (Vite proxies `/api` to `http://localhost:4020`).

## API smoke
- `GET /api/health`
- `GET /api/queue` (public-safe)
- `GET /api/patients`, `GET /api/patients/:id` (staff detail)
- `POST /api/patients`, `PATCH /api/patients/:id`
- `POST /api/patients/:id/billing/ledger`
- `POST /api/demo/reset`
