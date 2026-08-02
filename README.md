# EventSched (JavaScript / Node.js Version)

A full JavaScript rewrite of the EventSched event scheduling system.
Backend: **Node.js + Express + Supabase (Postgres)** · Frontend: **HTML + CSS + JavaScript** (SPA-style pages, FullCalendar).

This project uses **Supabase** as its cloud Postgres database (replacing the original XAMPP/MySQL setup).

---

## Features

- **Login** (`admin` / `admin123` seeded in `supabase-schema.sql`) with session-based auth
- **User dashboard** (`/dashboard.html`):
  - FullCalendar view of public events (color-coded by status)
  - List view of events
  - "Full Date" days grayed out (from `date_availability`)
  - Event request form (submits as `pending`, notifies admin by email)
- **Admin dashboard** (`/admin.html`):
  - User Management (add / edit / delete / search users)
  - Event Management (FullCalendar + add / edit / delete events, click a date to mark it Open/Full)
  - Data Management (venue CRUD)
- **Email notifications** via Nodemailer (welcome email, new event request → admin)

---

## Requirements

- Node.js (v18+)
- A Supabase project (free tier is fine)

---

## Setup

### 1. Install dependencies

```bash
cd EventSched-js
npm install
```

### 2. Create the Supabase database schema

1. Open your Supabase project → **SQL Editor**.
2. Paste the contents of [`supabase-schema.sql`](./supabase-schema.sql) and run it.
3. This creates the tables (`users`, `venues`, `events`, `event_venues`, `date_availability`) and seeds the admin account (`admin` / `admin123`).

### 3. Configure environment variables

Copy `.env.example` to `.env` and fill in your Supabase credentials:

```bash
cp .env.example .env
```

```
SUPABASE_URL=https://<your-project>.supabase.co
SUPABASE_ANON_KEY=<your publishable / anon key>
SUPABASE_SERVICE_ROLE_KEY=<your secret / service role key>
```

- `SUPABASE_ANON_KEY` = **Publishable key** (safe to expose to the browser)
- `SUPABASE_SERVICE_ROLE_KEY` = **Secret key** (server-only! Never expose in browser code)

---

## Run

```bash
npm start
```

Then open: **http://localhost:3000**

Login:

| Username | Password | Role |
|----------|----------|------|
| `admin`  | `admin123` | Admin |

---

## Project Structure

```
EventSched-js/
├── server.js                # Express app entry point
├── db/supabase.js           # Supabase client (service role)
├── middleware/auth.js       # requireLogin / requireAdmin
├── routes/
│   ├── auth.js              # login / logout / me
│   ├── events.js            # public events + event request (admin email)
│   ├── admin.js             # users, events, venues CRUD + status auto-update
│   └── availability.js      # get/set date availability (open/full)
├── services/mailer.js       # Nodemailer wrapper (welcome + event notification)
├── public/
│   ├── index.html           # Login page
│   ├── dashboard.html       # User dashboard (calendar + list + request form)
│   ├── admin.html           # Admin dashboard (users, events, venues)
│   ├── css/                 # Styles (adapted from the PHP project)
│   └── js/                  # Frontend JavaScript
└── .env.example             # Environment template (Supabase keys)
```

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/login` | Login (returns user + redirect target) |
| POST | `/api/auth/logout` | Logout |
| GET  | `/api/auth/me` | Current session user |
| GET  | `/api/events` | Public calendar events |
| GET  | `/api/events/venues` | Public venue list (for the user event request form) |
| POST | `/api/events` | Submit event request (user) / add event (admin with `from_admin`) |
| GET  | `/api/availability?date=YYYY-MM-DD` | Get date availability |
| POST | `/api/availability` | Set date availability (admin) |
| GET  | `/api/admin/users` | List users |
| GET  | `/api/admin/users/search?q=` | Search users |
| POST | `/api/admin/users` | Add user |
| PUT  | `/api/admin/users/:id` | Edit user |
| DELETE | `/api/admin/users/:id` | Delete user |
| GET  | `/api/admin/events` | All events + calendar events |
| PUT  | `/api/admin/events/:id` | Update event |
| DELETE | `/api/admin/events/:id` | Delete event |
| GET  | `/api/admin/venues` | List venues |
| POST | `/api/admin/venues` | Add venue |
| PUT  | `/api/admin/venues/:id` | Update venue |
| DELETE | `/api/admin/venues/:id` | Delete venue |

---

## Database

Uses **Supabase (Postgres)**. Tables: `users`, `venues`, `events`, `event_venues`, `date_availability`.
The original MySQL `eventsched` database is no longer required.

