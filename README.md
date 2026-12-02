# MEETCOM — Meet Better. Plan Smarter.

Enterprise meeting room booking, conflict prevention, and workspace scheduling platform built with React, Vite, Express, Drizzle ORM, and PostgreSQL.

## Architecture Overview

- **Frontend (`src/`)**: React 19, React Router DOM, Axios (`VITE_API_URL`), Recharts, Lucide React, and modular CSS3 stylesheets (`src/styles/`).
- **Backend (`server.ts`, `src/server/`)**: Express REST API with organized controllers, services, JWT + Firebase Auth verification middleware, role-based access control (`EMPLOYEE`, `ADMINISTRATOR`, `MANAGEMENT`), and rate-limited auth endpoints.
- **Database (`src/db/`, `migrations/`)**: PostgreSQL (Cloud SQL) managed via Drizzle ORM with a transactional double-layer booking conflict engine backed by a PostgreSQL `btree_gist` range exclusion constraint (`bookings_no_overlap`).
- **Company Timezone**: All meeting schedules and validations use `Africa/Kigali` (UTC+02:00).

## Key Security & Booking Integrity Features

1. **Double-Layer Conflict Prevention**:
   - **Backend Transaction Validation**: Overlapping active (`CONFIRMED` / `PENDING`) reservations on the same room are rejected with HTTP `409 Conflict`.
   - **PostgreSQL Exclusion Constraint**: `EXCLUDE USING gist (room_id WITH =, tstzrange(start_at, end_at, '[)') WITH &&) WHERE (status IN ('CONFIRMED', 'PENDING'))` guarantees zero overlapping concurrent bookings at the database engine level while allowing back-to-back slots (`10:00–11:00` and `11:00–12:00`) and freeing slots immediately upon cancellation.
2. **Role-Based Access Control (RBAC)**:
   - `EMPLOYEE`: View rooms, check availability, book rooms, manage own reservations, view calendar & notifications, update profile.
   - `MANAGEMENT`: Read-only executive overview, utilization statistics, departmental analytics, and historical reports.
   - `ADMINISTRATOR`: Full room inventory CRUD, employee account & role provisioning, company-wide booking management, analytics, and workspace settings.

## Commands

```bash
# Start full-stack dev server (Express API + Vite frontend on port 3000)
npm run dev

# Typecheck
npm run lint

# Build production frontend bundle
npm run build

# Start production server
npm start

# Run automated backend API & conflict tests
npm test
```

## Seeded Test Accounts

The database automatically seeds departments, 5 meeting rooms, initial sample bookings, and role accounts on first access:

| Role | Email | Password |
| :--- | :--- | :--- |
| Administrator | `admin@meetcom.rw` | `Admin@2026!` |
| Management | `management@meetcom.rw` | `Manager@2026!` |
| Employee | `grace.uwase@meetcom.rw` | `Employee@2026!` |
| Employee | `jp.mugisha@meetcom.rw` | `Employee@2026!` |

Google Workspace Sign-In is also supported via Firebase Authentication.
