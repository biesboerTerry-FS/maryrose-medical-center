# MaryRose Medical Center

Clinical intake and triage demo for MaryRose Medical Center.

## Features
- Patient-facing queue showing **first name + last initial** for privacy.
- Staff intake form for new patients.
- Triage board for status/priority updates and discharge.
- Express API + Vite React client.

## Run locally
```bash
cd server && npm install && npm run dev
cd client && npm install && npm run dev
```
Client: http://localhost:5177 (proxies `/api` to `http://localhost:4020`).

## API
- `GET /api/queue` - public queue (first name + last initial)
- `GET /api/patients` - staff view
- `POST /api/patients` - intake
- `PATCH /api/patients/:id` - triage/status update
